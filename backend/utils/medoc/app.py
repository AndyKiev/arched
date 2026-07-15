# import configparser
# import json
# import os
# import time
# from datetime import datetime, timedelta
# from urllib.parse import quote
#
import requests


# def get_request():
#     """
#     curl -X 'GET' \
#   'http://10.127.0.21:63777/api/System/GetOrgCode?edrpou=35442481' \
#   -H 'accept: text/plain' \
#   -H 'X-API-Key: b058102c-971a-468e-8def-69658542390f'
#     """
#
#     url = "http://10.127.0.21:63777/api/System/GetOrgCode"
#     headers = {"X-API-Key": "b058102c-971a-468e-8def-69658542390f"}
#     headers = {}
#     params = {"edrpou": 35442481}
#
#     response = requests.get(
#         url,
#         headers=headers,
#         params=params,
#     )
#
#     x = 1
#
#
# get_request()


import base64
import requests


card_code = 2357005

# pdf

# url = "http://10.127.0.21:63777/api/Info/PrintDocPDF"
#
# payload = {"idOrg": 779, "cardCode": card_code, "facsimile": True}
# response = requests.request("GET", url, params=payload)
#
# data = response.json()
#
# for d in data:
#     pdf_bytes = base64.b64decode(d["File"])
#
#     with open("docs/" + d["FileName"], "wb") as f:
#         f.write(pdf_bytes)
#
#     print(f"PDF file saved as {d['FileName']}")


# квитанція /api/Info/GetDocKVT

# url = "http://10.127.0.21:63777/api/Info/GetDocKVT"
#
# payload = {"idOrg": 779, "cardCode": card_code}
# params = {"cardCode": 779, "exDocID": card_code}
#
# response = requests.request("GET", url, params=params)
#
# data = response.json()
#
# for d in data:
#     if d["opertype"] != 9:
#         continue
#
#     with open("docs/" + d["filename"], "w", encoding="utf-8") as f:
#         f.write(d["kvt_text"])
#
#     print(f"PDF file saved as {d['filename']}")

# with sign

url = r"http://10.127.0.21:63777/api/Info/GetSignedDoc"

payload = {"idOrg": 779, "cardCode": 2246849, "dataType": 1}
response = requests.request("GET", url, params=payload)

data = response.json()
pdf_bytes = base64.b64decode(data["File"])

with open("docs_our/" + data["FileName"], "wb") as f:
    f.write(pdf_bytes)

print(f"File saved as {data['FileName']}")

# with testing
# /api/System/GetTemplatesReestr
# url = "http://10.127.0.21:63777/api/System/GetTemplatesReestr"
#
# response = requests.request("GET", url)
#
# data = response.json()
#
# import json
#
# with open("data.json", "w", encoding="utf-8") as f:
#     json.dump(data, f, indent=4, ensure_ascii=False)
#
# print(f"success")


# url = "http://10.127.0.21:63777/api/Info/GetPrimaryReestr"
#
# payload = {"idOrg": 779, "docType": -1, "moveType": -1, dateFrom, dateEnd}
# response = requests.request("GET", url, params=payload)
#
# data = response.json()
