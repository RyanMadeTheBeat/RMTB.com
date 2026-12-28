#!/usr/bin/env python3
"""Writes the time zone table inside currency.js. Only needed when a country changes currency.
Reads the time zone list that comes with macOS and Linux. Run: python3 tools/build_currency.py"""
from pathlib import Path
import re
COUNTRIES = """
EUR AD AT AX BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT RE SI SK SM TF VA XK YT
USD US AS BQ EC FM GU IO MH MP PA PR PW SV TC TL UM VG VI ZW
GBP GB GG IM JE GS | GIP GI | SEK SE | NOK NO SJ BV | DKK DK FO GL | ISK IS | CHF CH LI | PLN PL | CZK CZ | HUF HU | RON RO | RSD RS | BAM BA | MKD MK | ALL AL | MDL MD | UAH UA | BYN BY | RUB RU | TRY TR
GEL GE | AMD AM | AZN AZ | KZT KZ | UZS UZ | KGS KG | TJS TJ | TMT TM | MNT MN
CAD CA | MXN MX | GTQ GT | HNL HN | NIO NI | CRC CR | BZD BZ | CUP CU | DOP DO | HTG HT | JMD JM | TTD TT | BBD BB | BSD BS | BMD BM | KYD KY | AWG AW | XCG CW SX | XCD AG AI DM GD KN LC MS VC | GYD GY | SRD SR
BRL BR | ARS AR | CLP CL | COP CO | PEN PE | UYU UY | PYG PY | BOB BO | VES VE | FKP FK
AUD AU CC CX HM KI NF NR TV | NZD NZ CK NU PN TK | FJD FJ | PGK PG | SBD SB | TOP TO | WST WS | VUV VU | XPF NC PF WF
JPY JP | CNY CN | HKD HK | TWD TW | MOP MO | KRW KR | KPW KP | INR IN | PKR PK | BDT BD | LKR LK | NPR NP | BTN BT | MVR MV | THB TH | VND VN | LAK LA | KHR KH | MMK MM | MYR MY | SGD SG | IDR ID | PHP PH | BND BN
AED AE | SAR SA | QAR QA | KWD KW | BHD BH | OMR OM | JOD JO | ILS IL PS | LBP LB | SYP SY | IQD IQ | IRR IR | YER YE | AFN AF
ZAR ZA | NAD NA | BWP BW | SZL SZ | LSL LS | ZMW ZM | MZN MZ | MWK MW | MGA MG | MUR MU | SCR SC | KMF KM | KES KE | UGX UG | TZS TZ | RWF RW | BIF BI | ETB ET | ERN ER | DJF DJ | SOS SO | SDG SD | SSP SS | EGP EG | LYD LY | TND TN | DZD DZ | MAD MA EH | MRU MR | NGN NG | GHS GH | SLE SL | LRD LR | GMD GM | GNF GN | CVE CV | STN ST | AOA AO | CDF CD | SHP SH
XOF BF BJ CI GW ML NE SN TG | XAF CF CG CM GA GQ TD
"""
money = {}
for part in re.split(r'[|\n]', COUNTRIES):
    code, *lands = part.split() or ['']
    money.update({land: code for land in lands})
info = Path('/usr/share/zoneinfo')
zones = {}
for line in (info / 'zone.tab').read_text().splitlines():
    if line[0] != '#':
        land, _, zone, *_ = line.split('\t')
        if land in money: zones[zone] = money[land]
        elif land != 'AQ': print('no currency for', land)
for line in (info / 'tzdata.zi').read_text().splitlines():
    if line.startswith('L '):
        _, target, alias = line.split()
        if target in zones and alias not in zones and '/' in alias and not alias.startswith('Etc'): zones[alias] = zones[target]
default = lambda z: 'EUR' if z.startswith('Europe/') else 'USD'
rows = {}
for zone, code in sorted(zones.items()):
    if code != default(zone): rows.setdefault(code, []).append(zone)
table = '{\n' + ',\n'.join(f" {code}:'{' '.join(names)}'" for code, names in sorted(rows.items())) + '\n}'
path = Path(__file__).resolve().parent.parent / 'currency.js'
text = path.read_text(encoding='utf-8')
path.write_text(re.sub(r'const ZONES=\{.*?\n\};', lambda m: f'const ZONES={table};', text, flags=re.S), encoding='utf-8')
print(len(zones), 'time zones,', len(rows), 'currencies')
