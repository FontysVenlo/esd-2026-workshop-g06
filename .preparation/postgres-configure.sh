#!/bin/sh
set -e

if [ "$(id -u)" -ne 0 ]; then
    echo "Run this script as root." >&2
    exit 1
fi

printf "Enter Student ID (without leading 0): "
read -r student_id </dev/tty

case "$student_id" in
    ''|*[!0-9]*)
        echo "Invalid Student ID: must be numeric." >&2
        exit 1
        ;;
esac

rc-update add postgresql
rc-service postgresql start

sed -i -E "s/^#?listen_addresses = 'localhost'/listen_addresses = '*'/" /etc/postgresql/postgresql.conf
sed -i -E "s/^#?ssl = off/ssl = off/" /etc/postgresql/postgresql.conf
sed -i "s|^# TYPE.*|host esd esd 10.0.${student_id}.1/32 scram-sha-256|" /etc/postgresql/pg_hba.conf

su - postgres -c "psql -c \"CREATE USER esd WITH ENCRYPTED PASSWORD 'workshop';\""
su - postgres -c "psql -c \"CREATE DATABASE esd;\""
su - postgres -c "psql -c \"GRANT ALL PRIVILEGES ON DATABASE esd TO esd;\""
su - postgres -c "psql -d esd -c \"GRANT ALL ON SCHEMA public TO esd;\""
su - postgres -c "psql -d esd -c \"SET ROLE esd; CREATE TABLE tenant (id integer);\""
su - postgres -c "psql -d esd -c \"SET ROLE esd; INSERT INTO tenant (id) VALUES (${student_id});\""

rc-service postgresql restart