# backend/utils/meti_central/uploadre_legal_entity.py
import asyncio
from typing import Iterable, Dict, List, Tuple, TypeVar

from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from backend.config import settings
from backend.database import db_helper
from backend.database.manager import get_async_meti_cursor
from backend.utils.meti_central.sql_legal_entity import legal_entities
from backend.models import LegalEntity, Supplier

T = TypeVar("T")


async def fetch_legal_entities_from_meti() -> list[dict]:
    async with get_async_meti_cursor(settings.db_meti_central) as cursor:
        sql = legal_entities.strip().rstrip(";")
        await cursor.execute(sql)
        columns = [d[0].lower() for d in cursor.description]
        rows = await cursor.fetchall()
        return [dict(zip(columns, r)) for r in rows]


def chunked(seq: Iterable[T], size: int = 1000) -> Iterable[list[T]]:
    buf: list[T] = []
    for x in seq:
        buf.append(x)
        if len(buf) >= size:
            yield buf
            buf = []
    if buf:
        yield buf

def _norm_name(s: str | None) -> str:
    if s is None:
        return ""
    return " ".join(s.split()).strip()

def _to_int_or_none(v) -> int | None:
    try:
        if v is None:
            return None
        return int(str(v).strip())
    except (ValueError, TypeError):
        return None


async def _load_existing_les_by_reg_numbers(
    session: AsyncSession, reg_numbers: set[int]
) -> Dict[int, LegalEntity]:
    out: Dict[int, LegalEntity] = {}
    if not reg_numbers:
        return out
    for chunk in chunked(reg_numbers, 1000):
        res = await session.execute(
            select(LegalEntity).where(LegalEntity.reg_number.in_(chunk))
        )
        for le in res.scalars().all():
            out[le.reg_number] = le
    return out

async def _load_existing_les_by_names_with_null_reg(
    session: AsyncSession, names: set[str]
) -> Dict[str, LegalEntity]:
    out: Dict[str, LegalEntity] = {}
    if not names:
        return out
    for chunk in chunked(names, 1000):
        res = await session.execute(
            select(LegalEntity).where(
                and_(LegalEntity.reg_number.is_(None), LegalEntity.name.in_(chunk))
            )
        )
        for le in res.scalars().all():
            out[_norm_name(le.name)] = le
    return out

async def _load_existing_sups_by_codes(
    session: AsyncSession, supplier_codes: set[int]
) -> Dict[int, Supplier]:
    out: Dict[int, Supplier] = {}
    if not supplier_codes:
        return out
    for chunk in chunked(supplier_codes, 1000):
        res = await session.execute(
            select(Supplier).where(Supplier.supplier_code.in_(chunk))
        )
        for sup in res.scalars().all():
            out[sup.supplier_code] = sup
    return out

async def _load_existing_nullcode_sups_for_le_ids(
    session: AsyncSession, le_ids: set[int]
) -> Dict[Tuple[int, str], Supplier]:
    out: Dict[Tuple[int, str], Supplier] = {}
    if not le_ids:
        return out
    for chunk in chunked(le_ids, 1000):
        res = await session.execute(
            select(Supplier).where(
                and_(Supplier.legal_entity_id.in_(chunk), Supplier.supplier_code.is_(None))
            )
        )
        for sup in res.scalars().all():
            out[(sup.legal_entity_id, _norm_name(sup.name))] = sup
    return out


async def upsert_legal_entities_and_suppliers(
    session: AsyncSession, rows: Iterable[dict]
) -> dict:
    prepared: list[dict] = []
    for r in rows:
        reg_number = _to_int_or_none(r.get("edrpo_or_ipn"))  # може бути None
        supplier_code = _to_int_or_none(r.get("code"))       # може бути None
        name = _norm_name(r.get("supplier"))
        prepared.append({
            "reg_number": reg_number,
            "supplier_code": supplier_code,
            "name": name,
        })

    if not prepared:
        return {"inserted_les": 0, "updated_les": 0, "inserted_sup": 0, "updated_sup": 0}

    reg_numbers_num = {p["reg_number"] for p in prepared if p["reg_number"] is not None}
    names_with_null_reg = {p["name"] for p in prepared if p["reg_number"] is None and p["name"]}

    existing_les_by_reg = await _load_existing_les_by_reg_numbers(session, reg_numbers_num)
    existing_les_by_name_null = await _load_existing_les_by_names_with_null_reg(session, names_with_null_reg)

    inserted_les = 0
    updated_les = 0

    for reg in reg_numbers_num:
        incoming_names = [p["name"] for p in prepared if p["reg_number"] == reg and p["name"]]
        incoming_name = _norm_name(incoming_names[0]) if incoming_names else ""

        le = existing_les_by_reg.get(reg)
        if le is None:
            le = LegalEntity(
                name=incoming_name or "",
                reg_number=reg,
                is_auchan=False,
            )
            session.add(le)
            existing_les_by_reg[reg] = le
            inserted_les += 1
        else:
            if incoming_name and _norm_name(le.name) != incoming_name:
                le.name = incoming_name
                updated_les += 1

    for nm in names_with_null_reg:
        key = _norm_name(nm)
        le = existing_les_by_name_null.get(key)
        if le is None:
            le = LegalEntity(
                name=key or "",
                reg_number=None,
                is_auchan=False,
            )
            session.add(le)
            existing_les_by_name_null[key] = le
            inserted_les += 1
        else:
            if _norm_name(le.name) != key:
                le.name = key
                updated_les += 1

    await session.flush()

    supplier_codes_num = {p["supplier_code"] for p in prepared if p["supplier_code"] is not None}
    existing_sups_by_code = await _load_existing_sups_by_codes(session, supplier_codes_num)


    involved_le_ids: set[int] = set()
    for p in prepared:
        reg = p["reg_number"]
        name = p["name"]
        if reg is not None:
            le = existing_les_by_reg.get(reg)
        else:
            le = existing_les_by_name_null.get(_norm_name(name))
        if le:
            involved_le_ids.add(le.id)

    existing_nullcode_sups: Dict[Tuple[int, str], Supplier] = await _load_existing_nullcode_sups_for_le_ids(
        session, involved_le_ids
    )

    inserted_sup = 0
    updated_sup = 0

    for p in prepared:
        reg = p["reg_number"]
        code = p["supplier_code"]
        name = _norm_name(p["name"])

        le = existing_les_by_reg.get(reg) if reg is not None else existing_les_by_name_null.get(name)
        if le is None:
            continue

        if code is not None:
            sup = existing_sups_by_code.get(code)
            if sup is None:
                sup = Supplier(
                    supplier_code=code,
                    legal_entity_id=le.id,
                    name=name or "",
                )
                session.add(sup)
                existing_sups_by_code[code] = sup
                inserted_sup += 1
            else:
                changed = False
                if sup.legal_entity_id != le.id:
                    sup.legal_entity_id = le.id
                    changed = True
                if name and _norm_name(sup.name) != name:
                    sup.name = name
                    changed = True
                if changed:
                    updated_sup += 1
        else:
            key = (le.id, name)
            sup = existing_nullcode_sups.get(key)
            if sup is None:
                sup = Supplier(
                    supplier_code=None,
                    legal_entity_id=le.id,
                    name=name or "",
                )
                session.add(sup)
                existing_nullcode_sups[key] = sup
                inserted_sup += 1
            else:
                if name and _norm_name(sup.name) != name:
                    sup.name = name
                    updated_sup += 1

    await session.commit()

    return {
        "inserted_les": inserted_les,
        "updated_les": updated_les,
        "inserted_sup": inserted_sup,
        "updated_sup": updated_sup,
    }


async def run_upload() -> dict:
    raw = await fetch_legal_entities_from_meti()
    async with db_helper.session_factory() as session:
        return await upsert_legal_entities_and_suppliers(session, raw)


if __name__ == "__main__":
    result = asyncio.run(run_upload())
    print("Upload result:", result)
