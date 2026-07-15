import requests


proxy = {
    "http": "http://UKR0033811:1234Store00%21%21@proxy:3128",
    "https": "http://UKR0033811:1234Store00%21%21@proxy:3128",
}

response = requests.get(
    "https://google.com/",
    # headers=headers,
    proxies=proxy,
    # params=params,
    # timeout=(request_creds["connect_timeout"], request_creds["read_timeout"]),
    # verify=True,
)


x = 1
