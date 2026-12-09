// @ts-check
/* state.js → Default texts (FAQ, reviews, navigation, categories, payments, cities, templates).
   Pure data built from window.BRAND; consumed by 01a-default-state.js (buildState / hydrate). */

/**
 * Builds the default text constants for one `ctx`.
 * @param {Record<string, any>} ctx shared state context
 */
export function createDefaultTexts(ctx) {
  const B = window.BRAND || {};
  const BN = { ar: B.name?.ar || "متجر", fr: B.name?.fr || "Store" };
  const bt = (ar, fr) => ctx.txt(ar.split("{brand}").join(BN.ar), fr.split("{brand}").join(BN.fr));

  function descriptions() {
    return {
      Smartphone: bt(
        "هاتف أصلي تم فحصه وتنظيفه واختباره من طرف خبراء {brand}. يعمل بكفاءة عالية.",
        "Téléphone d’origine inspecté, nettoyé et testé par les experts {brand}. Il fonctionne parfaitement."
      ),
      Laptop: ctx.txt(
        "حاسوب محمول تم اختباره مكونًا بمكون. يصلح للعمل والدراسة والاستخدام اليومي.",
        "Ordinateur portable testé composant par composant. Idéal pour le travail, les études et l’usage quotidien."
      ),
      Macbook: bt(
        "MacBook مع macOS مثبت وجاهز للاستخدام. تم فحص البطارية ولوحة المفاتيح والمنافذ بواسطة خبراء {brand}.",
        "MacBook avec macOS installé et prêt à l’emploi. Batterie, clavier et ports vérifiés par les experts {brand}."
      ),
      Tablets: ctx.txt(
        "جهاز لوحي تم فحصه بالكامل، مناسب للقراءة والعمل والترفيه.",
        "Tablette entièrement vérifiée, idéale pour lire, travailler et se divertir."
      ),
      Playstation: ctx.txt(
        "جهاز ألعاب تم اختباره وتنظيفه، ويأتي مع ملحقاته الأساسية.",
        "Console de jeu testée et nettoyée, livrée avec ses accessoires essentiels."
      ),
      "Apple Watch": ctx.txt(
        "ساعة ذكية تم فحص البطارية والشاشة والحساسات.",
        "Montre connectée : batterie, écran et capteurs vérifiés."
      ),
      Accessories: ctx.txt(
        "ملحق أصلي تم فحصه لضمان التوافق والجودة.",
        "Accessoire d’origine contrôlé pour garantir compatibilité et qualité."
      )
    };
  }

  function faqs() {
    return [
      {
        id: "faq-1",
        q: ctx.txt("هل الأجهزة مفحوصة؟", "Les appareils sont-ils contrôlés ?"),
        a: ctx.txt(
          "نعم. كل جهاز يُفحص ويُختبر قبل البيع.",
          "Oui. Chaque appareil est contrôlé et testé avant la vente."
        )
      },
      {
        id: "faq-2",
        q: ctx.txt("ما مدة الضمان؟", "Quelle est la durée de la garantie ?"),
        a: ctx.txt(
          "مدة الضمان يحددها المتجر. إن ظهرت شارة ضمان على الموقع فهي المرجع.",
          "La durée de garantie est fixée par la boutique. Le badge affiché sur le site fait foi."
        )
      },
      {
        id: "faq-3",
        q: ctx.txt("هل يمكنني الإرجاع؟", "Puis-je retourner l’appareil ?"),
        a: ctx.txt(
          "نعم، لديك {returnDays} أيام لإرجاع الجهاز في حالته الأصلية إذا لم يعجبك.",
          "Oui, vous avez {returnDays} jours pour retourner l’appareil dans son état d’origine s’il ne vous convient pas."
        )
      },
      {
        id: "faq-4",
        q: ctx.txt("هل التوصيل مجاني؟", "La livraison est-elle gratuite ?"),
        a: ctx.txt(
          "التوصيل مجاني داخل نواكشوط. المدن الأخرى لها رسوم تظهر عند إتمام الطلب.",
          "La livraison est gratuite à Nouakchott. Les autres villes ont des frais affichés lors de la commande."
        )
      },
      {
        id: "faq-5",
        q: ctx.txt("كيف أدفع؟", "Comment payer ?"),
        a: ctx.txt(
          "يمكنك الدفع عبر بنكيلي، مصرفي، سداد، كليك أو نقدًا عند الاستلام. الدفع عبر بنكيلي يمنحك خصمًا 10%.",
          "Vous pouvez payer via Bankily, Masrvi, Sedad, Click ou en espèces à la livraison."
        )
      },
      {
        id: "faq-6",
        q: ctx.txt("هل البطارية أصلية؟", "La batterie est-elle d’origine ?"),
        a: ctx.txt(
          "نفحص صحة البطارية ونعرض النسبة على صفحة المنتج. البطاريات المستبدلة تكون معتمدة ومضمونة.",
          "Nous contrôlons la santé de la batterie et affichons le pourcentage sur la fiche produit. Les batteries remplacées sont certifiées et garanties."
        )
      }
    ];
  }

  function homeReviews() {
    return [];
  }

  function nav() {
    return [
      {
        id: "anniversary",
        label: ctx.txt("عروض", "Offres"),
        href: "collection.html?handle=special-offers",
        flame: true,
        visible: true
      },
      {
        id: "iphones",
        label: ctx.txt("هواتف", "Téléphones"),
        href: "collection.html?handle=phones",
        visible: true
      },
      {
        id: "laptops",
        label: ctx.txt("حواسيب", "Ordinateurs"),
        href: "collection.html?handle=laptops",
        visible: true
      },
      {
        id: "accessories",
        label: ctx.txt("ملحقات", "Accessoires"),
        href: "collection.html?handle=accessories",
        visible: true
      },
      { id: "help", label: ctx.txt("تواصل", "Contact"), href: "page.html?slug=contact", visible: true }
    ];
  }

  function collectionTitles() {
    return {
      "special-offers": ctx.txt("عروض", "Offres"),
      "restore-anniversary": ctx.txt("عروض", "Offres"),
      phones: ctx.txt("هواتف ذكية", "Smartphones"),
      "refurbished-iphones": ctx.txt("هواتف آيفون", "iPhones"),
      android: ctx.txt("أندرويد", "Android"),
      "used-samsung": ctx.txt("هواتف أندرويد", "Android"),
      laptops: ctx.txt("حواسيب محمولة", "Laptops"),
      "laptops-used-refurbished": ctx.txt("حواسيب محمولة", "Ordinateurs portables"),
      macbooks: ctx.txt("حواسيب للمبدعين", "Creator Laptops"),
      "refurbished-macbooks": ctx.txt("حواسيب للمبدعين", "Creator Laptops"),
      tablets: ctx.txt("أجهزة لوحية", "Tablets"),
      ipads: ctx.txt("أجهزة لوحية", "Tablettes"),
      watches: ctx.txt("ساعات ذكية", "Smartwatches"),
      "apple-watches": ctx.txt("ساعات آبل", "Montres Apple"),
      audio: ctx.txt("صوتيات", "Audio"),
      chargers: ctx.txt("شواحن وطاقة", "Chargeurs et câbles"),
      "chargers-power-banks-cables": ctx.txt("شواحن وبطاريات وكابلات", "Chargeurs, batteries et câbles"),
      gaming: ctx.txt("ألعاب", "Gaming"),
      accessories: ctx.txt("حافظات وحماية", "Cases & Protection"),
      "cases-screen-protectors": ctx.txt("محافظ وواقيات شاشة", "Coques et protections d’écran")
    };
  }

  function categories() {
    return [
      {
        label: ctx.txt("عروض", "Offres"),
        handle: "special-offers",
        image: "assets/img/cats/offers.jpg"
      },
      { label: ctx.txt("هواتف ذكية", "Smartphones"), handle: "phones", image: "assets/img/cats/phones.jpg" },
      { label: ctx.txt("أندرويد", "Android"), handle: "android", image: "assets/img/cats/android.jpg" },
      {
        label: ctx.txt("حواسيب للمبدعين", "Creator Laptops"),
        handle: "macbooks",
        image: "assets/img/cats/macbooks.jpg"
      },
      {
        label: ctx.txt("حواسيب محمولة", "Laptops"),
        handle: "laptops",
        image: "assets/img/cats/laptops.jpg"
      },
      { label: ctx.txt("أجهزة لوحية", "Tablets"), handle: "tablets", image: "assets/img/cats/tablets.jpg" },
      {
        label: ctx.txt("ساعات ذكية", "Smartwatches"),
        handle: "watches",
        image: "assets/img/cats/watches.jpg"
      },
      { label: ctx.txt("صوتيات", "Audio"), handle: "audio", image: "assets/img/cats/audio.jpg" },
      {
        label: ctx.txt("شواحن وكابلات", "Chargeurs et câbles"),
        handle: "chargers",
        image: "assets/img/cats/chargers.jpg"
      },
      { label: ctx.txt("ألعاب", "Gaming"), handle: "gaming", image: "assets/img/cats/gaming.jpg" },
      {
        label: ctx.txt("ملحقات", "Accessoires"),
        handle: "accessories",
        image: "assets/img/cats/accessories.jpg"
      }
    ];
  }

  function payments() {
    return [
      {
        id: "bankily",
        name: ctx.txt("بنكيلي", "Bankily"),
        color: "#00a651",
        image: "assets/img/payments/bankily.png",
        active: true,
        discount: 0,
        account: "",
        note: ctx.txt("", "")
      },
      {
        id: "masrvi",
        name: ctx.txt("مصرفي", "Masrvi"),
        color: "#0b6fb8",
        image: "assets/img/payments/masrvi.jpg",
        active: true,
        discount: 0,
        note: ctx.txt("تحويل فوري عبر مصرفي", "Paiement instantané via Masrvi")
      },
      {
        id: "sedad",
        name: ctx.txt("سداد", "Sedad"),
        color: "#6f42c1",
        image: "assets/img/payments/sedad.png",
        active: true,
        discount: 0,
        note: ctx.txt("الدفع عبر تطبيق سداد", "Paiement avec l’application Sedad")
      },
      {
        id: "click",
        name: ctx.txt("كليك", "Click"),
        color: "#e67e22",
        image: "assets/img/payments/click.png",
        active: true,
        discount: 0,
        note: ctx.txt("الدفع عبر كليك", "Paiement avec Click")
      },
      {
        id: "cod",
        name: ctx.txt("الدفع عند الاستلام", "Paiement à la livraison"),
        color: "#2d3436",
        image: "assets/img/payments/cod.svg",
        active: true,
        discount: 0,
        note: ctx.txt("ادفع نقدًا عند استلام طلبك", "Payez en espèces à la réception")
      }
    ];
  }

  function cities() {
    return [
      {
        id: "nouakchott",
        name: ctx.txt("نواكشوط", "Nouakchott"),
        fee: 0,
        days: ctx.txt("1–2 أيام", "1–2 jours"),
        active: true
      },
      {
        id: "nouadhibou",
        name: ctx.txt("نواذيبو", "Nouadhibou"),
        fee: 500,
        days: ctx.txt("2–3 أيام", "2–3 jours"),
        active: true
      },
      { id: "rosso", name: ctx.txt("روصو", "Rosso"), fee: 600, days: ctx.txt("2–3 أيام", "2–3 jours"), active: true },
      { id: "kiffa", name: ctx.txt("كيفة", "Kiffa"), fee: 800, days: ctx.txt("3–5 أيام", "3–5 jours"), active: true },
      { id: "kaedi", name: ctx.txt("كيهيدي", "Kaédi"), fee: 700, days: ctx.txt("3–5 أيام", "3–5 jours"), active: true },
      { id: "atar", name: ctx.txt("أطار", "Atar"), fee: 900, days: ctx.txt("3–5 أيام", "3–5 jours"), active: true },
      {
        id: "zouerat",
        name: ctx.txt("الزويرات", "Zouérat"),
        fee: 1200,
        days: ctx.txt("4–6 أيام", "4–6 jours"),
        active: true
      },
      { id: "nema", name: ctx.txt("النعمة", "Néma"), fee: 1200, days: ctx.txt("4–7 أيام", "4–7 jours"), active: true },
      {
        id: "tidjikja",
        name: ctx.txt("تجكجة", "Tidjikja"),
        fee: 1000,
        days: ctx.txt("3–5 أيام", "3–5 jours"),
        active: true
      },
      {
        id: "selibaby",
        name: ctx.txt("سيليبابي", "Sélibaby"),
        fee: 900,
        days: ctx.txt("4–6 أيام", "4–6 jours"),
        active: true
      },
      { id: "aleg", name: ctx.txt("ألاك", "Aleg"), fee: 700, days: ctx.txt("3–5 أيام", "3–5 jours"), active: true },
      {
        id: "boutilimit",
        name: ctx.txt("بوتلميت", "Boutilimit"),
        fee: 500,
        days: ctx.txt("2–4 أيام", "2–4 jours"),
        active: true
      }
    ];
  }

  function orderTemplate() {
    return {
      ar: "مرحباً {store} 👋\nأريد تأكيد هذا الطلب:\n\nرقم الطلب: {order_id}\nالاسم: {name}\nالهاتف: {phone}\nالمدينة: {city}\nالعنوان: {address}\nطريقة الدفع: {payment}\n\nالمنتجات:\n{items}\n\nالمجموع الفرعي: {subtotal}\nالشحن: {shipping}\nالخصم: {discount}\nالإجمالي: {total}\n\nملاحظات: {notes}",
      fr: "Bonjour {store} 👋\nJe souhaite confirmer cette commande :\n\nN° de commande : {order_id}\nNom : {name}\nTéléphone : {phone}\nVille : {city}\nAdresse : {address}\nPaiement : {payment}\n\nProduits :\n{items}\n\nSous-total : {subtotal}\nLivraison : {shipping}\nRéduction : {discount}\nTotal : {total}\n\nNotes : {notes}"
    };
  }

  function whatsappTemplates() {
    return {
      confirm: {
        ar: "مرحباً {name}، تم تأكيد طلبك {order_id} من {store}. سنبدأ تجهيزه ونخبرك عند الشحن. شكراً لثقتك!",
        fr: "Bonjour {name}, votre commande {order_id} chez {store} est confirmée. Nous préparons votre colis et vous informerons dès l’expédition. Merci !"
      },
      shipped: {
        ar: "مرحباً {name}، طلبك {order_id} تم شحنه وهو في الطريق إليك. سنوافيك برقم التتبع قريباً.",
        fr: "Bonjour {name}, votre commande {order_id} a été expédiée et est en route. Nous vous enverrons le numéro de suivi très bientôt."
      },
      delivered: {
        ar: "مرحباً {name}، نأمل أن تكون راضياً عن طلبك {order_id}. إذا احتجت أي مساعدة أو ضمان، راسلنا هنا.",
        fr: "Bonjour {name}, nous espérons que votre commande {order_id} vous satisfait. Pour toute aide ou garantie, écrivez-nous ici."
      }
    };
  }

  return {
    TYPE_DESCRIPTIONS: descriptions(),
    DEFAULT_FAQS: faqs(),
    DEFAULT_HOME_REVIEWS: homeReviews(),
    DEFAULT_NAV: nav(),
    COLLECTION_TITLES: collectionTitles(),
    DEFAULT_CATEGORIES: categories(),
    DEFAULT_PAYMENTS: payments(),
    DEFAULT_CITIES: cities(),
    DEFAULT_ORDER_TEMPLATE: orderTemplate(),
    DEFAULT_WHATSAPP_TEMPLATES: whatsappTemplates()
  };
}

/** Registers the default text constants on `ctx` (called by state.js before the content builders). */
export function install(ctx) {
  Object.assign(ctx, createDefaultTexts(ctx));
}
