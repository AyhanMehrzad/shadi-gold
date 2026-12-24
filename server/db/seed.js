import { ensureChartOfAccounts } from '../services/accounting.js';
import { ensureInvoiceForOrder } from '../services/invoiceService.js';
import { db, getPricingSettings } from './database.js';

export function ensureSeedData() {
  getPricingSettings();
  ensureChartOfAccounts();

  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount === 0) {
    db.prepare(`
      INSERT INTO users (phone, email, full_name, national_id, ring_size, role, status)
      VALUES
        ('09149145942', 'admin@shadigold.ir', 'رنجبر خطیب (مدیریت شادی گلد)', '1371234567', '58', 'admin', 'active'),
        ('09141112233', 'negar.tabrizi@example.ir', 'نگار تبریزی', '1378899001', '53', 'customer', 'active'),
        ('09143334455', 'sina.azar@example.ir', 'سینا آذرخش', '1365544332', '60', 'customer', 'active')
    `).run();

    const customer = db.prepare('SELECT id FROM users WHERE phone = ?').get('09141112233');
    if (customer) {
      db.prepare(`
        INSERT INTO addresses (user_id, label, postal_code, province, city, district, full_address, lat, lng, is_tabriz_zone, is_default)
        VALUES (?, 'منزل (ولیعصر تبریز)', '5157913456', 'آذربایجان شرقی', 'تبریز', 'ولیعصر و رشدیه', 'تبریز، ولیعصر، خیابان فروغی، پلاک ۱۲، واحد ۳', 38.0642, 46.3575, 1, 1)
      `).run(customer.id);
    }
  }

  const prodCount = db.prepare('SELECT COUNT(*) AS count FROM products').get().count;
  if (prodCount === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (
        slug, sku, title_fa, title_en, category_slug, collection_slug,
        short_desc_fa, description_fa, gold_karat, net_weight_grams, stone_weight_grams,
        stone_price_irt, ojrat_type, ojrat_value, profit_percent, vat_percent,
        stock_qty, low_stock_threshold, is_made_to_order, lead_time_days,
        default_metal, default_gem, model_url, showcase_mode, is_featured, status, sales_count
      ) VALUES (
        @slug, @sku, @title_fa, @title_en, @category_slug, @collection_slug,
        @short_desc_fa, @description_fa, @gold_karat, @net_weight_grams, @stone_weight_grams,
        @stone_price_irt, @ojrat_type, @ojrat_value, @profit_percent, @vat_percent,
        @stock_qty, @low_stock_threshold, @is_made_to_order, @lead_time_days,
        @default_metal, @default_gem, @model_url, @showcase_mode, @is_featured, @status, @sales_count
      )
    `);

    const products = [
      {
        slug: 'solitaire-royal-tabriz-ring',
        sku: 'SG-RNG-101',
        title_fa: 'انگشتر تک‌نگین سولیتر رویال شادی‌گلد',
        title_en: 'ShadiGold Royal Solitaire Ring',
        category_slug: 'rings',
        collection_slug: 'bridal-royale',
        short_desc_fa: 'طراحی انحصاری گالری شادی گلد تبریز با تراش ۵۷ وجهی تولکوفسکی و رینگ طلای ۱۸ عیار.',
        description_fa: 'ساخته‌شده با شمش طلای ۷۵۰ عیار و چنگک‌های دقیق شش‌پر جهت حداکثر بازتاب نور در نگین برلیان. مناسب نامزدی و هدایای خاص با قابلیت حکاکی لیزری رایگان در کارگاه مجتمع کوه نور.',
        gold_karat: 18,
        net_weight_grams: 4.28,
        stone_weight_grams: 0.18,
        stone_price_irt: 12500000,
        ojrat_type: 'percent',
        ojrat_value: 16,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 3,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 2,
        default_metal: 'yellow-gold',
        default_gem: 'diamond',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'glb',
        is_featured: 1,
        status: 'active',
        sales_count: 42,
      },
      {
        slug: 'emerald-velvet-crown-ring',
        sku: 'SG-RNG-102',
        title_fa: 'انگشتر تاج زمرد کلمبیا و طلای شامپاینی',
        title_en: 'Emerald Velvet Crown Ring',
        category_slug: 'rings',
        collection_slug: 'emerald-heritage',
        short_desc_fa: 'الهام‌گرفته از هویت مخمل زمردی شادی‌گلد با نگین زمرد طبیعی و هاله میکروست.',
        description_fa: 'ترکیب باشکوه طلای ۱۸ عیار شامپاینی و زمرد سبز تیره با ضریب شکست نور طبیعی. طراحی‌شده برای جلوه اشرافی در مهمانی‌ها و کلکسیون شخصی.',
        gold_karat: 18,
        net_weight_grams: 5.15,
        stone_weight_grams: 0.35,
        stone_price_irt: 18400000,
        ojrat_type: 'percent',
        ojrat_value: 18,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 2,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 3,
        default_metal: 'champagne-gold',
        default_gem: 'emerald',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'glb',
        is_featured: 1,
        status: 'active',
        sales_count: 31,
      },
      {
        slug: 'minimal-gift-teardrop-necklace',
        sku: 'SG-NCK-201',
        title_fa: 'گردنبند اشک زمرد و زنجیر فانتزی ظریف',
        title_en: 'Minimal Teardrop Gift Necklace',
        category_slug: 'necklaces',
        collection_slug: 'gift-fantasy',
        short_desc_fa: 'گزینه ایده‌آل هدیه و کادویی زیر ۲۵ میلیون تومان با وزن سبک و درخشش چشم‌نواز.',
        description_fa: 'زنجیر رولو ۱۸ عیار با آویز اشکی ظریف، طراحی‌شده ویژه هدایای روزانه، سالگرد و کادویی لوکس همراه با جعبه مخمل زمردی شادی‌گلد.',
        gold_karat: 18,
        net_weight_grams: 2.35,
        stone_weight_grams: 0.08,
        stone_price_irt: 1800000,
        ojrat_type: 'percent',
        ojrat_value: 14,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 6,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 1,
        default_metal: 'yellow-gold',
        default_gem: 'emerald',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'diamond',
        is_featured: 1,
        status: 'active',
        sales_count: 58,
      },
      {
        slug: 'eternity-pavet-diamond-bracelet',
        sku: 'SG-BRC-301',
        title_fa: 'دستبند تنیس تمام‌تراش برلیان اترنیتی',
        title_en: 'Eternity Pavé Tennis Bracelet',
        category_slug: 'bracelets',
        collection_slug: 'high-jewelry',
        short_desc_fa: 'انعطاف بی‌نقص روی مچ دست با قفل دوضامن مخفی و نگین‌های برلیان درجه‌یک.',
        description_fa: 'ساخت‌دست استادکاران گالری شادی گلد با ردیف منظم پایه‌های طلای ۱۸ عیار و تراش یکنواخت برلیان سفید برای درخشش ۳۶۰ درجه.',
        gold_karat: 18,
        net_weight_grams: 8.6,
        stone_weight_grams: 0.72,
        stone_price_irt: 24000000,
        ojrat_type: 'percent',
        ojrat_value: 17,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 1,
        low_stock_threshold: 2,
        is_made_to_order: 1,
        lead_time_days: 5,
        default_metal: 'platinum',
        default_gem: 'diamond',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'diamond',
        is_featured: 1,
        status: 'low',
        sales_count: 19,
      },
      {
        slug: 'atelier-halo-drop-earrings',
        sku: 'SG-EAR-401',
        title_fa: 'گوشواره آویز هالو جواهرنشان تبریز',
        title_en: 'Atelier Halo Drop Earrings',
        category_slug: 'earrings',
        collection_slug: 'emerald-heritage',
        short_desc_fa: 'گوشواره مجلسی کشیده با سنگ کانونی زمرد و فریم برلیان با توازن وزن کامل.',
        description_fa: 'قفل میخی ایمن به همراه بالانس دقیق وزن برای راحتی استفاده طولانی‌مدت در مراسم عروسی و مجالس رسمی.',
        gold_karat: 18,
        net_weight_grams: 6.45,
        stone_weight_grams: 0.42,
        stone_price_irt: 15600000,
        ojrat_type: 'percent',
        ojrat_value: 18,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 2,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 2,
        default_metal: 'yellow-gold',
        default_gem: 'emerald',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'diamond',
        is_featured: 1,
        status: 'active',
        sales_count: 24,
      },
      {
        slug: 'rose-gold-fantasy-pendant',
        sku: 'SG-GFT-501',
        title_fa: 'مدال فانتزی رزگلد و یاقوت سرخ هدیه',
        title_en: 'Rose Gold Ruby Fantasy Pendant',
        category_slug: 'gift-fantasy',
        collection_slug: 'gift-fantasy',
        short_desc_fa: 'طراحی مدرن و کادویی سبک با رگه‌های رزگلد ۱۸ عیار و نگین یاقوت سرخ.',
        description_fa: 'انتخابی محبوب برای هدیه تولد و ولنتاین با وزن اقتصادی و بسته‌بندی اختصاصی شادی گلد به همراه کارت تبریک طلاکوب.',
        gold_karat: 18,
        net_weight_grams: 1.62,
        stone_weight_grams: 0.05,
        stone_price_irt: 1200000,
        ojrat_type: 'percent',
        ojrat_value: 15,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 8,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 1,
        default_metal: 'rose-gold',
        default_gem: 'ruby',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'diamond',
        is_featured: 0,
        status: 'active',
        sales_count: 67,
      },
      {
        slug: 'twin-wedding-band-classic',
        sku: 'SG-RNG-103',
        title_fa: 'ست رینگ ازدواج کلاسیک برش الماسی',
        title_en: 'Classic Diamond-Cut Wedding Band',
        category_slug: 'rings',
        collection_slug: 'bridal-royale',
        short_desc_fa: 'حلقه ازدواج راحت‌دست (Comfort Fit) با پرداخت آینه‌ای و قابلیت حکاکی نام و تاریخ.',
        description_fa: 'رینگ تمام‌طلای ۱۸ عیار با پروفیل داخلی گرد جهت راحتی مداوم روی انگشت؛ موجود در رنگ زرد، رزگلد و سفید.',
        gold_karat: 18,
        net_weight_grams: 3.9,
        stone_weight_grams: 0,
        stone_price_irt: 0,
        ojrat_type: 'percent',
        ojrat_value: 11,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 5,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 2,
        default_metal: 'yellow-gold',
        default_gem: 'champagne-diamond',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'glb',
        is_featured: 0,
        status: 'active',
        sales_count: 49,
      },
      {
        slug: 'sapphire-azure-solitaire',
        sku: 'SG-RNG-104',
        title_fa: 'انگشتر سولیتر یاقوت کبود و پلاتین‌فام',
        title_en: 'Azure Sapphire Solitaire Ring',
        category_slug: 'rings',
        collection_slug: 'high-jewelry',
        short_desc_fa: 'تک‌نگین یاقوت کبود سلطنتی روی رکاب طلای سفید ۱۸ عیار با درخشش سرد و مدرن.',
        description_fa: 'تلفیق رنگ لاجوردی یاقوت کبود سیلان و آلیاژ طلای سفید ۷۵۰ عیار با آبکاری رودیوم ضدحساسیت.',
        gold_karat: 18,
        net_weight_grams: 4.75,
        stone_weight_grams: 0.25,
        stone_price_irt: 14800000,
        ojrat_type: 'percent',
        ojrat_value: 16,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 2,
        low_stock_threshold: 2,
        is_made_to_order: 1,
        lead_time_days: 4,
        default_metal: 'platinum',
        default_gem: 'sapphire',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'glb',
        is_featured: 1,
        status: 'active',
        sales_count: 22,
      },
      {
        slug: 'persian-coin-pendant-24k',
        sku: 'SG-INV-601',
        title_fa: 'شمش آویز ۲۴ عیار سوئیسی با پلمپ رسمی',
        title_en: '24K Investment Gold Bar Pendant',
        category_slug: 'coins-bars',
        collection_slug: 'investment-gold',
        short_desc_fa: 'شمش طلای خالص ۹۹۹.۹ گرمی با اجرت حداقلی و بسته‌بندی ضدتقلب با هولوگرام.',
        description_fa: 'گزینه هوشمندانه برای حفظ ارزش سرمایه و هدیه ماندگار، دارای کد سریال منحصربه‌فرد قابل استعلام و فاکتور رسمی اتحادیه.',
        gold_karat: 24,
        net_weight_grams: 2.5,
        stone_weight_grams: 0,
        stone_price_irt: 0,
        ojrat_type: 'percent',
        ojrat_value: 5,
        profit_percent: 5,
        vat_percent: 10,
        stock_qty: 7,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 1,
        default_metal: 'yellow-gold',
        default_gem: 'champagne-diamond',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'diamond',
        is_featured: 0,
        status: 'active',
        sales_count: 83,
      },
      {
        slug: 'modern-bangle-sculpted-18k',
        sku: 'SG-BRC-302',
        title_fa: 'بنگل تراش مدرن ۱۸ عیار بدون نگین',
        title_en: 'Sculpted 18K Mirror Bangle',
        category_slug: 'bracelets',
        collection_slug: 'gift-fantasy',
        short_desc_fa: 'النگو دستبند لولادار تمام‌طلا با اجرت اقتصادی و استحکام بالا برای استفاده روزمره.',
        description_fa: 'بدون سنگ و کاملاً سرمایه‌ای با قفل ضامنی مستحکم، ساخته‌شده از طلای ۱۸ عیار زرد با فینیش براق.',
        gold_karat: 18,
        net_weight_grams: 9.2,
        stone_weight_grams: 0,
        stone_price_irt: 0,
        ojrat_type: 'percent',
        ojrat_value: 10,
        profit_percent: 7,
        vat_percent: 10,
        stock_qty: 3,
        low_stock_threshold: 2,
        is_made_to_order: 0,
        lead_time_days: 1,
        default_metal: 'yellow-gold',
        default_gem: 'diamond',
        model_url: '/models/shadigold-solitaire-ring.glb',
        showcase_mode: 'glb',
        is_featured: 0,
        status: 'active',
        sales_count: 36,
      },
    ];

    for (const p of products) {
      insertProd.run(p);
    }
  }

  const orderCount = db.prepare('SELECT COUNT(*) AS count FROM orders').get().count;
  if (orderCount === 0) {
    const customer = db.prepare('SELECT id FROM users WHERE phone = ?').get('09141112233');
    const ring = db.prepare('SELECT * FROM products WHERE slug = ?').get('solitaire-royal-tabriz-ring');
    if (customer && ring) {
      const orderRes = db
        .prepare(
          `INSERT INTO orders (
            order_code, user_id, customer_name, customer_phone, customer_national_id,
            shipping_method, postal_code, province, city, district, shipping_address,
            dest_lat, dest_lng, shipping_fee_irt, gold_rate_18k_irt, subtotal_irt, vat_irt, total_irt,
            payment_status, payment_gateway, payment_ref, order_status, tracking_barcode,
            delivery_otp, courier_name, courier_phone, estimated_arrival_text
          ) VALUES (
            'SG-1405-4821', ?, 'نگار تبریزی', '09141112233', '1378899001',
            'tabriz_vip', '5157913456', 'آذربایجان شرقی', 'تبریز', 'ولیعصر و رشدیه',
            'تبریز، ولیعصر، خیابان فروغی، پلاک ۱۲، واحد ۳',
            38.0642, 46.3575, 0, 6480000, 44350000, 685000, 45035000,
            'paid', 'zarinpal', 'ZP-99284172', 'out_for_delivery', 'TBZ-VIP-4821',
            '7492', 'امیرحسین فرهادی (پیک VIP)', '09140001122', 'امروز، حدود ۴۵ دقیقه دیگر'
          )`
        )
        .run(customer.id);

      const orderId = Number(orderRes.lastInsertRowid);
      db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, title_fa, sku, gold_karat, net_weight_grams,
          unit_gold_rate_irt, ojrat_irt, profit_irt, stone_irt, vat_irt, unit_total_irt,
          qty, selected_metal, selected_gem, ring_size, engraving_text
        ) VALUES (?, ?, ?, ?, 18, ?, 6480000, 4437500, 2251900, 12500000, 685000, 45035000, 1, 'yellow-gold', 'diamond', '53', 'S ♥ N')`
      ).run(orderId, ring.id, ring.title_fa, ring.sku, ring.net_weight_grams);

      const insertEvent = db.prepare(
        `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
         VALUES (?, ?, ?, ?, ?, ?)`
      );
      insertEvent.run(orderId, 'pending_review', 'ثبت سفارش و قفل نرخ طلا', 'سفارش با نرخ لحظه‌ای طلای ۱۸ عیار ثبت و پرداخت تأیید شد.', 'سامانه آنلاین شادی گلد', '');
      insertEvent.run(orderId, 'confirmed', 'تأیید وزن و صدور فاکتور اتحادیه', 'وزن خالص ۴.۲۸۰ گرم کنترل و شناسنامه اصالت صادر شد.', 'گالری شادی گلد — پلاک ۴۰ کوه نور', '');
      insertEvent.run(orderId, 'crafting_packed', 'پلمپ جعبه مخمل زمردی', 'بسته تحت پوشش بیمه کامل با کد رهگیری پلمپ شد.', 'نصف‌راه، مجتمع کوه نور، تبریز', '');
      insertEvent.run(orderId, 'in_transit', 'خروج از مجتمع کوه نور', 'مرسوله تحویل پیک اختصاصی VIP شادی‌گلد شد.', 'بلوار ۲۲ بهمن / نصف‌راه تبریز', 'حدود ۶۰ دقیقه');
      insertEvent.run(orderId, 'out_for_delivery', 'پیک در محدوده ولیعصر است', 'سفیر VIP نزدیک خیابان فروغی است؛ لطفاً کد تحویل ۴ رقمی را به پیک ارائه دهید.', 'ولیعصر، تبریز', 'حدود ۴۵ دقیقه دیگر');
    }

    const cust2 = db.prepare('SELECT id FROM users WHERE phone = ?').get('09143334455');
    const pendant = db.prepare('SELECT * FROM products WHERE slug = ?').get('minimal-gift-teardrop-necklace');
    if (cust2 && pendant) {
      const orderRes2 = db
        .prepare(
          `INSERT INTO orders (
            order_code, user_id, customer_name, customer_phone, customer_national_id,
            shipping_method, postal_code, province, city, district, shipping_address,
            dest_lat, dest_lng, shipping_fee_irt, gold_rate_18k_irt, subtotal_irt, vat_irt, total_irt,
            payment_status, payment_gateway, payment_ref, order_status, tracking_barcode,
            delivery_otp, courier_name, courier_phone, estimated_arrival_text
          ) VALUES (
            'SG-1405-4819', ?, 'سینا آذرخش', '09143334455', '1365544332',
            'iran_post', '1961533114', 'تهران', 'تهران', 'جردن / ولیعصر',
            'تهران، بلوار ناهید شرقی، پلاک ۱۸',
            35.7745, 51.4184, 380000, 6480000, 20150000, 310000, 20840000,
            'paid', 'mellat', 'ML-55829104', 'in_transit', '184290051477200419820114',
            '3816', 'پست پیشتاز بیمه‌شده', '193', '۲ روز کاری آینده'
          )`
        )
        .run(cust2.id);
      const oid2 = Number(orderRes2.lastInsertRowid);
      db.prepare(
        `INSERT INTO order_items (
          order_id, product_id, title_fa, sku, gold_karat, net_weight_grams,
          unit_gold_rate_irt, ojrat_irt, profit_irt, stone_irt, vat_irt, unit_total_irt,
          qty, selected_metal, selected_gem
        ) VALUES (?, ?, ?, ?, 18, ?, 6480000, 2131900, 1215000, 1800000, 310000, 20460000, 1, 'yellow-gold', 'emerald')`
      ).run(oid2, pendant.id, pendant.title_fa, pendant.sku, pendant.net_weight_grams);
      db.prepare(
        `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
         VALUES (?, 'in_transit', 'ارسال از مرکز مبادله پستی تبریز', 'مرسوله با بیمه کامل از تبریز به مقصد تهران رهسپار شد.', 'مرکز تجزیه و مبادلات تبریز', '۲ روز کاری')`
      ).run(oid2);
    }
  }

  // Ensure every paid order has an Official Guild Invoice + Double-Entry Ledger posting
  const paidOrders = db.prepare("SELECT id FROM orders WHERE payment_status = 'paid'").all();
  for (const po of paidOrders) {
    ensureInvoiceForOrder(po.id);
  }

  // Seed a sample online repair request if none exists
  const repCount = db.prepare('SELECT COUNT(*) AS c FROM repair_requests').get().c;
  if (repCount === 0) {
    const customer = db.prepare('SELECT id FROM users WHERE phone = ?').get('09141112233');
    db.prepare(
      `INSERT INTO repair_requests (
        repair_code, user_id, customer_name, customer_phone, item_type, issue_type,
        description_fa, estimated_gold_grams, gold_karat, base_labor_irt, estimated_total_irt, status
      ) VALUES (
        'SG-REP-2401', ?, 'نگار تبریزی', '09141112233', 'انگشتر سولیتر', 'resizing',
        'تغییر سایز انگشتر از ۵۴ به ۵۲ به همراه پرداخت و آبکاری مجدد', 0.25, 18, 650000, 2270000, 'in_repair'
      )`
    ).run(customer?.id || null);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  ensureSeedData();
  console.log('Seed completed cleanly.');
}
