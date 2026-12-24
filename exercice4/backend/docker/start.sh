#!/bin/sh
# Container start (Railway): cache config, migrate, load the data once, ensure the demo account, serve.
set -e
php artisan config:cache
php artisan route:cache
php artisan migrate --force --no-interaction
php artisan mc:import --if-empty --no-interaction
# one-time replacement of the data (backup first); remove the variable afterwards
if [ -n "$MC_REPLACE_DATA" ]; then php artisan mc:import --replace="$MC_REPLACE_DATA" --no-interaction; fi
php artisan mc:demo-roll --no-interaction
php artisan mc:demo-user --no-interaction
php artisan mc:platform-admin --no-interaction
# reminder e-mails: the Laravel scheduler runs beside the web server
php artisan schedule:work >/dev/null 2>&1 &
exec php artisan serve --host=0.0.0.0 --port="${PORT:-8080}" --no-reload
