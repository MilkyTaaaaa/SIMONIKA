#!/bin/bash
set -e

PORT=${PORT:-8080}

# Sesuaikan port Apache dengan environment PORT dari Render
sed -ri "s/Listen [0-9]+/Listen ${PORT}/g" /etc/apache2/ports.conf
sed -ri "s/<VirtualHost \*:[0-9]+>/<VirtualHost *:${PORT}>/g" /etc/apache2/sites-available/000-default.conf

php artisan config:clear
php artisan route:clear
php artisan migrate --force
php artisan db:seed --force

exec apache2-foreground