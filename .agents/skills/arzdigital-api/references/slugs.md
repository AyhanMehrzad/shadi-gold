# Verified ArzDigital API Slugs

Source: `https://console.arzdigital.com/gold-price-api/`, `/silver-price-api/`, `/exchange-rate-api/`.

All prices return in USD (`price`) and Iranian Toman (`price_irt`). Multiply `price_irt` by `10` for Rial (IRR).

## Gold (`type=commodity`)

| Asset (FA) | Slug | Unit |
| :--- | :--- | :--- |
| طلای ۱۸ عیار | `gold-gerami-18` | Per gram (750 purity) |
| طلای ۲۴ عیار | `gold-gerami-24` | Per gram (pure) |
| طلای ۲۲ عیار | `gold-gerami-22` | Per gram |
| طلای ۲۱ عیار | `gold-gerami-21` | Per gram |
| طلای ۱۴ عیار | `gold-gerami-14` | Per gram |
| طلای آب‌شده | `melted-gold-mithqal` | Per mithqal (4.608 g) |
| انس جهانی طلا | `gold-ounce` | Per troy ounce (31.1 g) |

## Iranian Gold Coins (`type=commodity`)

| Asset (FA) | Slug | Unit |
| :--- | :--- | :--- |
| سکه امامی | `emami-gold` | Per coin |
| سکه تمام بهار آزادی | `azadi-gold-full` | Per coin |
| نیم سکه | `azadi-gold-half` | Per coin |
| ربع سکه | `azadi-gold-quarter` | Per coin |
| سکه گرمی | `gerami-gold` | Per coin |

## Silver (`type=commodity`)

| Asset (FA) | Slug | Unit |
| :--- | :--- | :--- |
| انس جهانی نقره | `silver-ounce` | Per troy ounce (31.1 g) |

## Common Fiat Currencies (`type=fiat`)

| Code | Currency | Slug |
| :--- | :--- | :--- |
| USD | US Dollar | `united-states-dollar` |
| EUR | Euro | `euro` |
| AED | UAE Dirham | `united-arab-emirates-dirham` |
| GBP | British Pound | `pound-sterling` |
| TRY | Turkish Lira | `turkish-lira` |
| CNY | Chinese Yuan | `chinese-yuan` |
| CAD | Canadian Dollar | `canadian-dollar` |
| AUD | Australian Dollar | `australian-dollar` |
| CHF | Swiss Franc | `swiss-franc` |
| JPY | Japanese Yen | `japanese-yen` |
| SAR | Saudi Riyal | `saudi-riyal` |
| KWD | Kuwaiti Dinar | `kuwaiti-dinar` |
| QAR | Qatari Rial | `qatari-rial` |
| OMR | Omani Rial | `omani-rial` |
| RUB | Russian Ruble | `russian-ruble` |
| IQD | Iraqi Dinar | `iraqi-dinar` |
| AFN | Afghan Afghani | `afghan-afghani` |

*(91 fiat currencies total are available; query `GET /v1/assets?type=fiat&limit=100` to discover any others.)*

## Useful Crypto Slugs (if needed)

| Asset | Slug |
| :--- | :--- |
| Tether (USDT) | `tether` |
| Bitcoin (BTC) | `bitcoin` |
| Ethereum (ETH) | `ethereum` |
