import html
import os
import smtplib
import xml.etree.ElementTree as ET
import zipfile
from datetime import datetime
from email.message import EmailMessage
from io import BytesIO

import pandas as pd
from fastapi.responses import StreamingResponse
from weasyprint import HTML

from backend.config.logger import Logger


logger = Logger(__name__).get_logger()


def report_to_excel(reports):
    data = []
    columns = [
        "Назва звіту",
        "Номер звіту (код)",
        "ЄДРПОУ",
        "Тип документу",
        "Дата завантаження у провайдера",
        "Дата прийняття до обліку",
        "Тип звіту за періодичністю",
        "Рік",
    ]

    for d in reports:

        date_create = d.date_create.strftime("%d.%m.%Y") if d.date_create else None
        date_accept = d.date_accept.strftime("%d.%m.%Y") if d.date_accept else None
        year = d.date.strftime("%Y") if d.date else None

        row = [
            d.name,
            d.report_code.code,
            35442481,
            "Звіт",
            date_create,
            date_accept,
            {
                0: "місячний",
                10: "квартальний",
                20: "піврічний",
                25: "9 місяців",
                30: "річний",
            }[d.period],
            year,
        ]

        data.append(row)

    return pd.DataFrame(data, columns=columns)


def create_excel(data):
    df = report_to_excel(data)
    buffer = BytesIO()

    with pd.ExcelWriter(buffer, engine="xlsxwriter") as writer:
        df.to_excel(writer, index=False, sheet_name="Reports")
        workbook = writer.book
        worksheet = writer.sheets["Reports"]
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

        worksheet.set_column("A:A", 35, left_format)
        worksheet.set_column("B:D", 15, center_format)
        worksheet.set_column("E:G", 25, center_format)
        worksheet.set_column("H:H", 15, center_format)

        worksheet.freeze_panes(1, 0)

    buffer.seek(0)
    filename = f"reports_register_{datetime.now().strftime('%d-%m-%Y_%H-%M-%S')}.xlsx"

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"},
    )


STYLE = """
<style>
    body {
        font-family: Arial, sans-serif;
        font-size: 10px;
        padding: 20px;
    }

    .receipt {
        width: 600px;
        margin: 0 auto;
        background: white;
        border: 1px solid #000;
        border-collapse: collapse;
    }

    .receipt td,
    .receipt th {
        border: 1px solid #000;
        padding: 4px 6px;
        vertical-align: top;
    }

    .title {
        text-align: center;
        font-size: 10px;
        font-weight: bold;
    }

    .label {
        width: 100px;
        font-weight: bold;
        white-space: nowrap;
    }

    .value {
        text-align: center;
    }

    .small {
        font-size: 8px;
        color: #444;
    }

    .signature-table {
        width: 100%;
        border-collapse: collapse;
    }

    .signature-table td {
        border: 1px solid #000;
        padding: 6px;
    }
</style>
"""


def xml_to_table_data(xml_string: str):
    root = ET.fromstring(xml_string)

    # беремо тільки DECLARBODY
    body = root.find(".//DECLARBODY")

    data = {}
    for child in body:
        key = child.tag
        value = child.text.strip() if child.text else ""
        data[key] = value

    return data


def dict_to_html() -> str:
    html_content = """
    <!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<title>Квитанція №2</title>
{STYLE}
</head>
<body>

<table class="receipt">
    <tr>
        <th colspan="2" class="title">Квитанція № 2</th>
    </tr>

    <tr>
        <td class="label">Платник податків:</td>
        <td class="value">
            {HTIN}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(код згідно з ЄДРПОУ або РНОКПП або серія та номер паспорта)</span><br><br>

            {HNAME}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(найменування або прізвище, ім'я, по батькові)</span><br><br>

            {HEMAIL}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(адреса електронної пошти)</span>
        </td>
    </tr>

    <tr>
        <td class="label">Документ:</td>
        <td class="value">
            {HDOCKOD}<br>
            <hr style="width: 50%; margin: 0 auto;">
            <span class="small">(код форми документа)</span><br><br>

            {HDOCNAME}<br>

            <hr style="margin: 0 auto;">
            <span class="small">(назва документа звітності)</span><br><br>

            {HFILENAME}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(ім'я файлу)</span><br><br>

            {HDOCSTAN}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(стан документа)</span><br><br>

            {HPERIOD}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(назва звітного періоду)</span><br><br>

            {HDTERM}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(граничний термін подання)</span>
        </td>
    </tr>

    <tr>
        <td class="label">Підписи документа:</td>
        <td>

            <table style="width:100%; border-collapse:collapse;">
                <tr>
                    <td colspan="3" style="border:none; text-align: center;"><span class="small">(зазначається лише в залежності від статусу особи платника податків та складу <br> посадових осіб, що мають право підпису):</span></td>
                </tr>
                <tr>
                    <td style="width:25%; border:none; vertical-align: middle;">Печатка:</td>
                    <td style="width:25%; border:none; text-align: center; vertical-align: middle;">
                        {HTIN1}
                        <hr style="margin: 0 auto;">
                        <span class="small">(код згідно з ЄДРПОУ або РНОКПП або серія та номер паспорта)</span>
                    </td>
                    <td style="width:50%; border:none; text-align: center; vertical-align: middle;">
                        {HNAME1}
                        <hr style="margin: 0 auto;">
                        <span class="small">(найменування або прізвище, ім'я, по-батькові)</span>
                    </td>
                </tr>
                <tr>
                    <td style="border:none;">Керівник або фізична особа - платник податку, або співробітник з правом підпису ПН</td>
                    <td style="border:none; text-align: center; vertical-align: middle;">
                        {HKBOS}
                        <hr style="margin: 0 auto;">
                        <span class="small">(РНОКПП або серія та номер паспорта)</span>
                    </td>
                    <td style="border:none; text-align: center; vertical-align: middle;">
                        {HBOS}
                        <hr style="margin: 0 auto;">
                        <span class="small">(прізвище, ім'я, по-батькові)</span>
                    </td>
                </tr>
                <tr>
                    <td style="border:none;">бухгалтер</td>
                    <td style="border:none; text-align: center; vertical-align: middle;">
                        {HKBUH}
                        <hr style="margin: 0 auto;">
                        <span class="small">(РНОКПП або серія та номер паспорта)</span>
                    </td>
                    <td style="border:none; text-align: center; vertical-align: middle;">
                        {HBUH}
                        <hr style="margin: 0 auto;">
                        <span class="small">(прізвище, ім'я, по-батькові)</span>
                    </td>
                </tr>
            </table>

        </td>
    </tr>

    <tr>
        <td class="label">Результат обробки:</td>
        <td class="value">
            Документ доставлено до {HKODSTI} (код контролюючого органу)<br>
            <hr style="margin: 0 auto;"><br>

            {HSTI}
            <hr style="margin: 0 auto;">
            <span class="small">(Назва контролюючого органу)</span><br><br>
            
            {HRECEIVE}
            <hr style="margin: 0 auto;">
            <span class="small">(підрозділ-одержувач)</span><br><br>
            
            {HRESULT}<br>
            <hr style="margin: 0 auto;">
            {HDATE} {HTIME}<br>
            <hr style="margin: 0 auto;">
            <span class="small">(дата) (час)</span><br><br>
            
            Реєстраційний    № {HNUMREG}
        </td>
    </tr>

    <tr>
        <td class="label">Виявлені помилки:</td>
        <td>-</td>
    </tr>

    <tr>
        <td class="label">Відправник:</td>
        <td class="value">
            {HSENDER}
            <hr style="margin: 0 auto;">
            <span class="small">(інформація про відправника)</span>
        </td>
    </tr>
</table>

<div class="footer">
    {TEXT}
</div>

</body>
</html>
    """
    return html_content


def dict_to_pdf(data: dict, file_path="report.pdf"):
    s = dict_to_html()
    data.update({"STYLE": STYLE})
    html_string = s.format(
        STYLE=data.get("STYLE", ""),
        HTIN=data.get("HTIN", ""),
        HNAME=data.get("HNAME", ""),
        HEMAIL=data.get("HEMAIL", ""),
        HDOCKOD=data.get("HDOCKOD", ""),
        HDOCNAME=data.get("HDOCNAME", ""),
        HFILENAME=data.get("HFILENAME", ""),
        HDOCSTAN=data.get("HDOCSTAN", ""),
        HPERIOD=data.get("HPERIOD", ""),
        HDTERM=data.get("HDTERM", ""),
        HTIN1=data.get("HTIN1", ""),
        HNAME1=data.get("HNAME1", ""),
        HKBOS=data.get("HKBOS", ""),
        HBOS=data.get("HBOS", ""),
        HKBUH=data.get("HKBUH", ""),
        HBUH=data.get("HBUH", ""),
        HKODSTI=data.get("HKODSTI", "-"),
        HSTI=data.get("HSTI", ""),
        HRESULT=data.get("HRESULT", ""),
        HRECEIVE=data.get("HRECEIVE", "-"),
        HDATE=data.get("HDATE", ""),
        HTIME=data.get("HTIME", ""),
        HNUMREG=data.get("HNUMREG", ""),
        HSENDER=data.get("HSENDER", ""),
        TEXT=data.get("TEXT", ""),
    )
    HTML(string=html_string).write_pdf(file_path)


def clear_data(old_data: dict):

    if "HDATE" in old_data:
        date_ = old_data["HDATE"]
        old_data["ДАТА ПРИЙОМУ"] = datetime.strptime(date_, "%d%m%Y").strftime(
            "%d.%m.%Y"
        )

    if "HDATE" in old_data:
        try:
            old_data["HDATE"] = datetime.strptime(old_data["HDATE"], "%d%m%Y").strftime(
                "%d.%m.%Y"
            )
        except Exception:
            pass

    if "HDTERM" in old_data:
        try:
            old_data["HDTERM"] = datetime.strptime(
                old_data["HDTERM"], "%d%m%Y"
            ).strftime("%d.%m.%Y")
        except Exception:
            pass

    return old_data


def xml_to_pdf(xml_string: str, file_path="report.pdf"):
    data_raw = xml_to_table_data(xml_string)
    data = clear_data(data_raw)
    dict_to_pdf(data, file_path)


def get_accept_date(xml_string: str):
    data_raw = xml_to_table_data(xml_string)
    data = clear_data(data_raw)
    if data.get("ДАТА ПРИЙОМУ"):
        return datetime.strptime(data.get("ДАТА ПРИЙОМУ"), "%d.%m.%Y")


def chunk_list(items, size=3):
    for i in range(0, len(items), size):
        yield items[i : i + size]


def zip_folders_to_buffer(folders_chunk: list[list[str]]) -> BytesIO:
    """
    для декількох папок
    """

    buffer = BytesIO()

    with zipfile.ZipFile(
        buffer, mode="w", compression=zipfile.ZIP_DEFLATED
    ) as zip_file:

        for folder_name, folder_path in folders_chunk:
            if not os.path.exists(folder_path):
                continue

            for root, _, files in os.walk(folder_path):
                for file in files:

                    if file.endswith(".xml") or file.endswith(".XML"):
                        continue

                    full_path = os.path.join(root, file)

                    relative_path = os.path.relpath(full_path, folder_path)
                    arcname = os.path.join(folder_name, relative_path)

                    zip_file.write(full_path, arcname)

    buffer.seek(0)
    return buffer


def zip_folder_to_buffer(folder: list[str]) -> BytesIO:
    """
    для 1 папки
    """

    folder_name, folder_path = folder

    buffer = BytesIO()

    with zipfile.ZipFile(
        buffer, mode="w", compression=zipfile.ZIP_DEFLATED
    ) as zip_file:

        if os.path.exists(folder_path):
            for root, _, files in os.walk(folder_path):
                for file in files:

                    if file.endswith(".xml") or file.endswith(".XML"):
                        continue

                    full_path = os.path.join(root, file)
                    relative_path = os.path.relpath(full_path, folder_path)
                    arcname = os.path.join(folder_name, relative_path)
                    zip_file.write(full_path, arcname)

    buffer.seek(0)
    return buffer


def download_zip(zip_buffer: BytesIO, zip_name: str):
    attachment = f"attachment; filename={zip_name}"

    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": attachment},
    )


def download_reports(name: str, folder):
    zip_buffer = zip_folder_to_buffer(folder)
    return download_zip(zip_buffer, name)


def send_zip_to_email(
    zip_buffer: BytesIO,
    filename: str,
    smtp_host: str,
    login: str,
    password: str,
    sender_email: str,
    receiver_email: str,
):
    msg = EmailMessage()
    msg["Subject"] = f"Архів {filename}"
    msg["From"] = sender_email
    msg["To"] = receiver_email

    msg.set_content(f"У вкладенні архів: {filename}")

    msg.add_attachment(
        zip_buffer.getvalue(),
        maintype="application",
        subtype="zip",
        filename=filename,
    )

    conn = smtplib.SMTP(host=smtp_host)
    conn.login(login, password)
    conn.set_debuglevel(False)

    try:
        conn.sendmail(sender_email, receiver_email, msg.as_string())
    finally:
        conn.quit()


def send_folders_by_chunks(
    folders: list[list[str]],
    smtp_host: str,
    login: str,
    password: str,
    sender_email: str,
    receiver_email: str,
):

    for index, folders_chunk in enumerate(chunk_list(folders, 3), start=1):
        zip_buffer = zip_folders_to_buffer(folders_chunk)

        time_ = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"reports_part_{index}_{time_}.zip"

        send_zip_to_email(
            zip_buffer=zip_buffer,
            filename=filename,
            smtp_host=smtp_host,
            login=login,
            password=password,
            sender_email=sender_email,
            receiver_email=receiver_email,
        )
        logger.info(f"Відправлено {filename} на пошту {receiver_email}")
