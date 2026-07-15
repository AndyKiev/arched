from datetime import datetime
import io
import os

from fastapi.responses import StreamingResponse
import pandas as pd
from spire.doc import Document, FileFormat, Stream


def _check_file_type(file_type: str, available_types: list[str]) -> bool:
    return (
        (
            "zip" in available_types and "pdf" in available_types
        )  # якщо обрані і zip, і pdf
        or ("zip" in available_types and file_type == "zip")  # тільки zip
        or ("zip" not in available_types and file_type != "zip")  # не zip
    )


def _convert_to_pdf(path: str) -> tuple:
    doc = Document()
    try:
        doc.LoadFromFile(path)

        spire_output_stream = Stream()

        doc.SaveToStream(spire_output_stream, FileFormat.PDF)
        pdf_bytes = spire_output_stream.ToArray()

        memory_buffer = io.BytesIO(pdf_bytes)
        memory_buffer.seek(0)

        new_filename = os.path.splitext(os.path.basename(path))[0] + ".pdf"

        return memory_buffer, new_filename

    finally:
        doc.Close()
        doc.Dispose()
        if "spire_output_stream" in locals():
            spire_output_stream.Close()
            spire_output_stream.Dispose()


def doc_to_excel(docs):
    data = []
    columns = [
        "Назва документу",
        "Дата документа",
        "Номер документу",
        "ЄДРПОУ",
        "Назва юр.особи",
        "Тип",
        "Дата завантаження у провайдера",
        "Джерело",
        "Категорія",
    ]

    category_map = {
        "in": "вхідний",
        "out": "вихідний",
    }

    for d in docs:
        auchan_id = d.auchan_legal_entity.id if d.auchan_legal_entity else None

        legal_entity_name = None

        names = sorted(d.legal_entities, key=lambda le: le.id == auchan_id)
        legal_entity_name = ", ".join([le.name for le in names])
        reg_number = names[0].reg_number

        date_created_str = (
            d.date_created.strftime("%d.%m.%Y") if d.date_created else None
        )
        date_str = d.date.strftime("%d.%m.%Y") if d.date else None

        doc_type = d.doc_type.name

        category_raw = d.direction
        category = category_map.get(category_raw, category_raw)

        row = [
            d.name,
            date_str,
            d.doc_number,
            reg_number,
            legal_entity_name,
            doc_type,
            date_created_str,
            d.doc_sources.name,
            category,
        ]

        data.append(row)

    return pd.DataFrame(data, columns=columns)


def create_excel(docs):
    df = doc_to_excel(docs)
    buffer = io.BytesIO()

    with pd.ExcelWriter(buffer, engine="xlsxwriter") as writer:
        df.to_excel(writer, index=False, sheet_name="Documents")
        workbook = writer.book
        worksheet = writer.sheets["Documents"]
        row_count, col_count = df.shape

        header_format = workbook.add_format(
            {
                "font_name": "Arial Narrow",
                "font_size": 11,
                "bold": True,
                "font_color": "#FFFFFF",
                "bg_color": "#4F81BD",
                "align": "center",
                "valign": "vcenter",
                "border": 1,
            }
        )

        center_format = workbook.add_format(
            {
                "font_name": "Calibri",
                "font_size": 11,
                "align": "center",
                "valign": "vcenter",
                "border": 1,
                "text_wrap": True,
            }
        )

        left_format = workbook.add_format(
            {
                "font_name": "Calibri",
                "font_size": 11,
                "align": "left",
                "valign": "vcenter",
                "border": 1,
                "text_wrap": True,
            }
        )

        columns_settings = [
            {"header": column, "header_format": header_format} for column in df.columns
        ]
        worksheet.add_table(
            0, 0, row_count, col_count - 1, {"columns": columns_settings, "style": None}
        )

        worksheet.set_column("A:A", 45, left_format)
        worksheet.set_column("B:D", 15, center_format)
        worksheet.set_column("E:F", 40, left_format)
        worksheet.set_column("G:I", 18, center_format)

        worksheet.freeze_panes(1, 0)

    buffer.seek(0)
    filename = f"documents_register_{datetime.now().strftime('%d-%m-%Y_%H-%M-%S')}.xlsx"

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )
