__all__ = (
    "BaseRepository",
    "LegalEntityRepository",
    "SupplierRepository"

)

from backend.repositories.base_repository import BaseRepository
from backend.repositories.rosters import LegalEntityRepository, SupplierRepository
