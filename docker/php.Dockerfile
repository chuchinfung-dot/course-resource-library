FROM php:8.3-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends unzip \
    && rm -rf /var/lib/apt/lists/* \
    && docker-php-ext-install pdo_mysql \
    && a2enmod rewrite

COPY docker/apache.conf /etc/apache2/conf-available/app.conf

RUN a2enconf app

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

WORKDIR /var/www/html
