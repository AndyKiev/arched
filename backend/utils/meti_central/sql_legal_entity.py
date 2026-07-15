legal_entities = """
SELECT
    fou_cdfo AS code,
    TRIM(fou_nm) AS supplier,
    COALESCE(fou_cdmagdes, fou_cdfisc) AS edrpo_or_ipn
FROM pruace.mgfou
"""