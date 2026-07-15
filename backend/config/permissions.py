from backend.config.user_groups import (
    ADMIN,
    ADMIN_USER,
    CONT_MANAGERS,
    MANAGERS,
    SPECIALISTS,
)

# TODO: create access level tables in
# db to store ui permissions configs

TIERS = {
    "specialist": {"tabs": ["documents", "reports"], "scopes": {}},
    "manager": {
        "tabs": ["documents", "reports", "loadingDocuments"],
        "scopes": {},
    },
    "cont_manager": {
        "tabs": [
            "documents",
            "reports",
            "loadingDocuments",
            "reconciliation",
            "directories",
        ],
        "scopes": {
            "directories": {"legal_entities": {"create": True, "view": True}},
        },
    },
    "admin_user": {
        "tabs": [
            "documents",
            "reports",
            "loadingDocuments",
            "reconciliation",
            "directories",
        ],
        "scopes": {
            "directories": {
                "sites": {"view": True},
                "doc_sources": {"view": True},
                "report_sources": {"view": True},
                "report_groups": {"view": True},
                "report_names": {"view": True},
                "report_codes": {"view": True},
                "doc_groups": {"view": True},
                "doc_types": {"view": True},
                "legal_entities": {"create": True, "view": True},
                "site_source_le_gln_link": {"view": True},
                "gln": {"view": True},
            },
        },
    },
    "admin": {
        "tabs": [
            "documents",
            "reports",
            "loadingDocuments",
            "directories",
            "reconciliation",
            "directories",
            "admin",
        ],
        "scopes": {
            "directories": {
                "sites": {"create": True, "view": True},
                "doc_sources": {"create": True, "view": True},
                "report_sources": {"create": True, "view": True},
                "report_groups": {"create": True, "view": True},
                "report_names": {"create": True, "view": True},
                "report_codes": {"create": True, "view": True},
                "doc_groups": {"create": True, "view": True},
                "doc_types": {"create": True, "view": True},
                "legal_entities": {"create": True, "view": True},
                "site_source_le_gln_link": {"create": True, "view": True},
                "gln": {"create": True, "view": True},
            },
            "admin": {
                "users_management": {"create": True, "view": True},
                "access_groups_management": {"create": True, "view": True},
            },
        },
    },
}

ROLE_PERMISSIONS = {
    **{group: TIERS["specialist"] for group in SPECIALISTS},
    **{group: TIERS["manager"] for group in MANAGERS},
    **{group: TIERS["cont_manager"] for group in CONT_MANAGERS},
    **{group: TIERS["admin_user"] for group in ADMIN_USER},
    **{group: TIERS["admin"] for group in ADMIN},
}


def deep_merge_permissions(base: dict, update: dict) -> dict:
    for key, value in update.items():
        if isinstance(value, dict) and key in base and isinstance(base[key], dict):
            deep_merge_permissions(base[key], value)
        else:
            if isinstance(value, bool):
                base[key] = base.get(key, False) or value
            else:
                base[key] = value
    return base
