import datetime
import smtplib

from settings import logger, MAIL_CREDS

from email.mime.application import MIMEApplication
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from os.path import basename


"""
[EMAIL]
SERVER = 148.197.101.32
USER = XUA2303001
PASSWORD = 2p9E!s@J
SENDER = penalty_suppl@auchan.ua
"""


SUBJECT_TEMPLATE = (
    'ТОВ "АШАН УКРАЇНА ГІПЕРМАРКЕТ". Зафіксовано порушення договору поставки.'
)

STYLE = """
    <style type="text/css" media="screen">
        table, th, td {
          border: 1px solid black;
          border-collapse: collapse;
          padding: 3px;
          text-align: center;
        }
        th {
          background-color: #96D4D4;
        }
    </style>
"""

BODY_TEMPLATE = """\
    <html>
    <head>
    {style}
    </head>
    <body>
    <p>Добрий день, шановний партнер!</p>
    <p>Інформуємо про зафіксований випадок порушення умов договору № {number} за {month} місяць. Детальна інформація наведена нижче в таблиці та у вкладенні:</p>
    <p></p>
    <table>
    <tr>
    <th>№ постачальника</th>
    <th>Назва постачальника</th>
    <th>№ замовлення</th>
    <th>Дата створення замовлення</th>
    <th>Сума замовлення</th>
    <th>Дата запланованої поставки</th>
    <th>Дата фактичної поставки</th>
    <th>Сума недопоставленого товару</th>
    <th>Кількість днів прострочення</th>
    <th>Штраф за недопоставку</th>
    <th>Штраф за несвоєчасну поставку</th>
    </tr>
    {table}
    </table>
    <br>
    <p>Просимо Вас в 2-х денний термін звернутися до відповідального менеджера {name} ({email}) та надати зворотній зв’язок.</p>
    </body>
    </html>
"""

month_number = int(datetime.datetime.now().strftime("%m")) - 1
MONTH_NAME_UKR = {
    1: "січень",
    2: "лютий",
    3: "березень",
    4: "квітень",
    5: "травень",
    6: "червень",
    7: "липень",
    8: "серпень",
    9: "вересень",
    10: "жовтень",
    11: "листопад",
    12: "грудень",
    0: "грудень",
}


def get_table_body(data):
    body = ""
    for d in data:

        date1, date2, date3 = "-", "-", "-"

        try:
            date1 = d[4].strftime("%d.%m.%Y") if d[4] else "-"
        except Exception:
            date1 = "-"

        try:
            date2 = d[6].strftime("%d.%m.%Y") if d[6] else "-"
        except Exception:
            date2 = "-"

        try:
            date3 = d[7].strftime("%d.%m.%Y") if d[7] else "-"
        except Exception:
            date3 = "-"

        body += """
            <tr>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
                <td>{}</td>
            </tr>

        """.format(
            d[0],
            d[1],
            d[2],
            date1,
            "{0:.2f}".format(d[5]),
            date2,
            date3,
            "{0:.2f}".format(d[8]),
            d[9] if d[9] == "nan" else "-",
            "{0:.2f}".format(d[10]),
            "{0:.2f}".format(d[11]),
        )

        if d[3] is None or d[6] is None or d[7] is None:
            logger.error(f"Datatime is None")

    return body


def send_letter(data):

    nb_dogovir = data["nb_dogovir"].iloc[0]
    supl_email = data["supl_email"].iloc[0]
    buyer_email = data["buyer_email"].iloc[0]
    buyer = data["buyer"].iloc[0]
    supl_number_ = data["supplier"].iloc[0]

    try:
        table_body = get_table_body(data.values.tolist())

    except Exception as e:
        logger.error(f"error {e}")
        return

    content = BODY_TEMPLATE.format(
        style=STYLE,
        number=nb_dogovir,
        month=MONTH_NAME_UKR.get(month_number),
        table=table_body,
        name=buyer,
        email=buyer_email,
    )

    subject = SUBJECT_TEMPLATE

    text_subtype = "html"

    # destination = [
    #     supl_email,
    #     buyer_email,
    #     "dsapsai@auchan.ua",
    # ]

    # TODO testing
    destination = [
        "dsapsai@auchan.ua",
    ]

    try:

        msg = MIMEMultipart()
        msg["Subject"] = subject
        msg["From"] = MAIL_CREDS["sender"]
        msg["To"] = ", ".join(destination)
        msg.attach(MIMEText(content, text_subtype))

        file_name = r"files/" + str(supl_number_) + "_" + str(buyer) + ".xlsx"

        with open(file_name, "rb") as f:
            part = MIMEApplication(f.read(), Name=basename(file_name))
            part["Content-Disposition"] = "attachment; filename=order_details.xlsx"
        msg.attach(part)

        conn = smtplib.SMTP(host=MAIL_CREDS["server"])
        conn.login(MAIL_CREDS["user"], MAIL_CREDS["password"])
        conn.set_debuglevel(False)

        logger.info("sending mail to {}".format(destination))
        logger.info("mail data {}".format(" ".join(map(str, data.values.tolist()))))

        try:
            conn.sendmail(MAIL_CREDS["sender"], destination, msg.as_string())
        finally:
            conn.quit()

    except Exception as e:
        logger.error(f"error {e}")

    else:
        logger.info("mail was sent successfully")
