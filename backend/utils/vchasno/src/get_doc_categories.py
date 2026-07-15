import csv
import requests
from urllib.parse import quote

USER_CREDS = {"user": "UKR0033811", "password": "1234Store00!!"}


def get_proxy(user_creds):
    proxy_url = f"http://{user_creds['user']}:{quote(user_creds['password'], safe='')}@proxy:3128"
    return {"http": proxy_url, "https": proxy_url}


def get_request():
    """
    Загальний збирач з пагінацією cursor
    """
    url = "https://vchasno.ua/api/v2/document-categories"
    headers = {"Authorization": "BlQ0aUnzbVhqtkrl6HNhnoMb1a8LZzXnIt2G"}
    headers = {"Authorization": "yWbuXK3eW2CUlGukKdqd0jPickFHNTmCFz6p"}
    proxy = get_proxy(USER_CREDS)

    all_items = []

    response = requests.get(
        url,
        headers=headers,
        proxies=proxy,
        verify=True,
    )

    response.raise_for_status()

    data = response.json() or []

    data2 = []
    for d in data:
        data2.append([d["category_id"], d["category_title"], d["is_public"]])

    x = 1
    with open("data123456.csv", "w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerows(data2)


get_request()
