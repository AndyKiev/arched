import pymssql

conn = pymssql.connect(
    server="10.127.42.121",
    user="AWAH-UA\\UKR0033811",
    password="7890Store00!!",
    database="TDoc",
)

c1 = conn.cursor()
c1.execute("SELECT * FROM INVOICE")
print(c1.fetchone())
