#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""يبني js/data.js من بنوك الأسئلة المستخرجة من حزم القناة (/tmp/dataset.json)."""
import json, io, os

SRC = '/tmp/dataset.json'
OUT = '/downloads/amel-gahez-app/js/data.js'

# name -> (id, emoji, aliases, videoId)
META = {
    'عامل تحميل وتنزيل': ('tahmil', '🏋️', ['تحميل', 'تنزيل', 'عمالة'], 'OOkn7EyhKw4'),
    'عامل تعبئة وتغليف': ('tabia', '📦', ['تعبئة', 'تغليف', 'باكدج'], '9utHUSeYeoQ'),
    'عامل إنشاءات': ('inshaat', '🧱', ['إنشاءات', 'مباني'], 'y7hi94HjTog'),
    'عامل ورشة': ('warsha', '🔧', ['ورشة', 'ورش'], 'xR6zZAz6IrI'),
    'عامل تنظيف مكاتب ومنشآت': ('tanzif', '🧽', ['تنظيف', 'نظافة', 'مكاتب'], 'XsXdNTQ7JLs'),
    'حلاق': ('hallaq', '✂️', ['حلاقة', 'باربر'], 'YbNFlxOe9bo'),
    'عامل تصنيع': ('tasnee', '🏭', ['تصنيع', 'مصنع'], 'Jg0YqrEt0aM'),
    'عامل مطبخ': ('matbakh', '🍳', ['مطبخ', 'مطاعم'], 'kmDpOZfoay8'),
    'عامل مخزن': ('makhzan', '🏬', ['مخزن', 'أمين مخزن', 'مستودع'], 'bc2fUFe2do8'),
    'طاهي': ('tahee', '👨‍🍳', ['طباخ', 'شيف'], 'QDdPLywrQz4'),
    'مضيف مطعم': ('mudeef', '🍽️', ['مضيف', 'مطعم', 'ويتر'], 'eEghhKXpv3E'),
    'عامل وضع ملصقات': ('malasqat', '🏷️', ['ملصقات', 'لصق'], 'eNLhX5qBiAQ'),
    'كهربائي مباني': ('kahraba', '⚡', ['كهربائي', 'كهرباء'], 'oethRGAJG30'),
    'نجار': ('najjar', '🪚', ['نجارة', 'موبيليا'], 'USDIoWSw8AI'),
    'سباك': ('sabak', '🚿', ['سباكة', 'مواسير'], 'Cgg7vdh_D6w'),
    'ميكانيكي سيارات': ('mekaniki', '🔩', ['ميكانيكا', 'سيارات'], 'zEF8T_xivcU'),
    'مبلط': ('muballet', '🔲', ['بلاط', 'سيراميك'], '3_jdgu-C3pQ'),
    'لحام': ('laham', '🔥', ['لحام', 'حدادة لحام'], 'RIZM4qTvYqQ'),
    'كهربائي سيارات': ('kahraba-sayarat', '🔌', ['كهرباء سيارات', 'بطارية'], 'Y9ehS730NMY'),
    'خباز': ('khabbaz', '🥖', ['خبز', 'مخبز'], 'n23fy3wIrrQ'),
    'دهان': ('dehan', '🎨', ['نقاش', 'دهانات', 'بوية'], 'hfsXwmzn4zc'),
    'حداد': ('haddad', '🔨', ['حدادة', 'حدايد'], 'iGDU8JY13H0'),
    'خياط ملابس رجالية': ('khiyat', '🧵', ['خياط', 'خياطة', 'تفصيل'], 'VbSqwe5-2-g'),
    'فني تكييف وتبريد': ('takyeef', '❄️', ['تكييف', 'تبريد', 'HVAC'], 'mjyzmmaHjGE'),
}

# ترتيب العرض: الأكثر مشاهدة على القناة الأول
ORDER = ['tahmil', 'tabia', 'zarai', 'inshaat', 'warsha', 'tanzif', 'hallaq', 'tasnee',
         'matbakh', 'sayeq', 'makhzan', 'bina', 'tahee', 'mudeef', 'malasqat', 'kahraba',
         'najjar', 'sabak', 'mekaniki', 'muballet', 'laham', 'kahraba-sayarat', 'khabbaz',
         'dehan', 'haddad', 'khiyat', 'takyeef']

# تاريخ النشر على القناة (من صفحة القناة) + ترتيب الفيديو في التاب: القائمة بتترتب بالأحدث نشرًا
PUBLISHED = {
    'tahmil': ('2026-11-29', 28),
    'tabia': ('2026-12-04', 23),
    'inshaat': ('2026-12-01', 26),
    'warsha': ('2026-12-05', 21),
    'tanzif': ('2026-11-29', 27),
    'hallaq': ('2026-12-07', 16),
    'tasnee': ('2026-12-06', 19),
    'matbakh': ('2026-12-07', 18),
    'makhzan': ('2026-12-02', 25),
    'tahee': ('2026-12-08', 13),
    'mudeef': ('2026-12-05', 22),
    'malasqat': ('2026-12-06', 20),
    'kahraba': ('2026-12-10', 10),
    'najjar': ('2026-12-09', 12),
    'sabak': ('2026-12-08', 14),
    'mekaniki': ('2026-12-12', 6),
    'muballet': ('2026-12-13', 4),
    'laham': ('2026-12-11', 9),
    'kahraba-sayarat': ('2026-12-13', 5),
    'khabbaz': ('2026-12-11', 8),
    'dehan': ('2026-12-14', 2),
    'haddad': ('2026-12-11', 7),
    'khiyat': ('2026-12-14', 0),
    'takyeef': ('2026-12-14', 1),
    'zarai': ('2026-11-29', 29),
    'sayeq': ('2026-12-07', 17),
    'bina': ('2026-12-03', 24),
}

# مهن ليها فيديو على القناة وبنك أسئلة لسه ما اتجهزش
# NOTE: جزار اتشالت من القائمة بقرار محمد 15 ديسمبر 2026 لحد ما الفيديو بتاعها ينشر.
# بنوك المهن التلاتة (عامل زراعي/سائق خاص/عامل بناء) مكتوبة يدويًا ومحفوظة في banks_extra.json
EXTRA_BANKS = {}
_bx = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'banks_extra.json')
if os.path.exists(_bx):
    EXTRA_BANKS = json.load(open(_bx, encoding='utf-8'))

SOON = [
    ('zarai', 'عامل زراعي', '🌱', ['زراعي', 'زراعة'], 'cYcWsl9Ka6s',
     'الفحص المهني عامل زراعي في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية'),
    ('bina', 'عامل بناء', '🧱', ['بناء', 'بنّاء'], 'SGndmRYN3DI',
     'الفحص المهني عامل بناء في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية'),
    ('sayeq', 'سائق خاص', '🚗', ['سائق', 'سواق'], 'QTHCXBqcBac',
     'الفحص المهني سائق خاص في السعودية 2026 | التفويض والرخصة وكل حاجة عن المهنة'),
]


# سؤال إضافي لسباك (باتفاق محمد، 15 ديسمبر 2026): بنك سباك الأصلي فيه 49 سؤال،
# والسؤال ده مكتوب بنفس أسلوب البنك عشان يكمّل 50، ومعلّم في البرنامج إنه إضافي.
EXTRA = {
    'سباك': [{
        'q': 'المحبس الرئيسي للمياه في البيت وظيفته إيه؟',
        'o': ['يقفل المياه عن البيت كله وقت الإصلاح أو الطوارئ',
              'يزوّد ضغط المياه في المواسير',
              'يسخّن المياه قبل ما تدخل الخلاط',
              'ينضف المياه من الشوائب والصدأ'],
        'c': 0,
        'why': 'المحبس الرئيسي بيقطع المياه عن البيت كله، وده أول حاجة تقفلها لو فيه تسريب أو هتفك حنفية، عشان تشتغل وإنت مطمّن.',
        'extra': True,
    }],
}

TITLES = {
    'OOkn7EyhKw4': 'الفحص المهني عامل تحميل وتنزيل في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    '9utHUSeYeoQ': 'الفحص المهني عامل تعبئة وتغليف في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'y7hi94HjTog': 'الفحص المهني عامل إنشاءات ومباني في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'xR6zZAz6IrI': 'الفحص المهني عامل ورشة في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'XsXdNTQ7JLs': 'الفحص المهني عامل نظافة و تنظيف مكاتب و منشآت في السعودية 2026 | 50 سؤال تدريبي',
    'YbNFlxOe9bo': 'الفحص المهني حلاق في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'Jg0YqrEt0aM': 'الفحص المهني عامل تصنيع في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'kmDpOZfoay8': 'الفحص المهني عامل مطبخ في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'bc2fUFe2do8': 'الفحص المهني أمين مخزن ومستودع ( عامل مخزن ) في السعودية 2026 | 50 سؤال تدريبي',
    'QDdPLywrQz4': 'الفحص المهني طباخ (طاهي) في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'eEghhKXpv3E': 'الفحص المهني مضيف مطعم في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'eNLhX5qBiAQ': 'الفحص المهني عامل وضع ملصقات في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'oethRGAJG30': 'الفحص المهني كهربائي مباني (كهربائي) في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'USDIoWSw8AI': 'الفحص المهني نجار في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'Cgg7vdh_D6w': 'الفحص المهني سباك في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'zEF8T_xivcU': 'الفحص المهني ميكانيكي سيارات في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    '3_jdgu-C3pQ': 'الفحص المهني مبلط في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'RIZM4qTvYqQ': 'الفحص المهني لحام ( لَحَّامٌ ) في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'Y9ehS730NMY': 'الفحص المهني كهربائي سيارات في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'n23fy3wIrrQ': 'الفحص المهني خباز في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'hfsXwmzn4zc': 'الفحص المهني دهان (نقاش) في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'iGDU8JY13H0': 'الفحص المهني حداد في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'VbSqwe5-2-g': 'الفحص المهني خياط ملابس رجالية (خياط) في السعودية 2026 | 50 سؤال تدريبي بالعامية المصرية',
    'mjyzmmaHjGE': 'الفحص المهني فني تكييف وتبريد ( ميكانيكي تدفئة وتهوية وتكييف ) في السعودية 2026 | 50 سؤال تدريبي',
}

data = json.load(open(SRC, encoding='utf-8'))
by_name = {o['name']: o for o in data}

occs = []
for name, (oid, emoji, aliases, vid) in META.items():
    src = by_name.get(name)
    if not src:
        print('MISSING BANK', name)
        continue
    qs = []
    for q in src['questions'][:50]:
        opts = [o.strip() for o in q['options']]
        if not (0 <= q['correct'] < len(opts)):
            continue
        qs.append({'q': q['q'].strip(), 'o': opts, 'c': q['correct'], 'why': (q.get('why') or '').strip()})
    for ex in EXTRA.get(name, []):
        if len(qs) < 50 and all(ex['q'] != x['q'] for x in qs):
            qs.append({'q': ex['q'], 'o': ex['o'], 'c': ex['c'], 'why': ex['why'], 'extra': True})
    occs.append({
        'id': oid,
        'name': name,
        'emoji': emoji,
        'aliases': aliases,
        'video': ('https://www.youtube.com/watch?v=' + vid) if vid else None,
        'videoId': vid,
        'videoTitle': TITLES.get(vid, ''),
        'questions': qs,
    })

for oid, name, emoji, aliases, vid, title in SOON:
    for ex in EXTRA.get(name, []):
        if len(qs) < 50 and all(ex['q'] != x['q'] for x in qs):
            qs.append({'q': ex['q'], 'o': ex['o'], 'c': ex['c'], 'why': ex['why'], 'extra': True})
    occs.append({
        'id': oid, 'name': name, 'emoji': emoji, 'aliases': aliases,
        'video': 'https://www.youtube.com/watch?v=' + vid, 'videoId': vid,
        'videoTitle': title, 'questions': EXTRA_BANKS.get(name, []),
    })

# المهن الجاهزة الأول، واللي أسئلتها لسه بتتجهز في الآخر
for o in occs:
    d = PUBLISHED.get(o['id'])
    o['published'] = d[0] if d else None
    o['_pos'] = d[1] if d else 999
# الأحدث نشرًا الأول، ولو نفس اليوم نرتب زي ترتيب القناة
occs.sort(key=lambda o: (o['published'] or '', -o['_pos']), reverse=True)
for o in occs:
    o.pop('_pos', None)

payload = {'updated': '2025-12-15', 'channel': 'https://www.youtube.com/@AmelGahez',
           'occupations': occs}
js = 'window.DATA = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n'
os.makedirs(os.path.dirname(OUT), exist_ok=True)
open(OUT, 'w', encoding='utf-8').write(js)

ready = [o for o in occs if len(o['questions']) >= 10]
print('occupations:', len(occs), 'ready:', len(ready), 'questions:', sum(len(o['questions']) for o in occs))
print('data.js size:', os.path.getsize(OUT))
for o in occs:
    print(f"  {o['id']:<16} {o['name']:<26} q={len(o['questions']):>2} video={'yes' if o['video'] else 'NO'}")
