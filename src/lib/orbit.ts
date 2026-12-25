// Shared public copy for the storefront, local preview and initial database seed.
export const orbit = {
  name: 'Orbit Healthcare',
  tagline: 'Best Solution For Medical Equipment',
  title: 'Orbit Healthcare | Laboratory Equipment & Reagents',
  description: 'Explore laboratory analyzers, instruments and reagents for hospitals, diagnostic centers and research labs in Bangladesh.',
  phone: '01710-271838',
  address: 'House #13, Road #2, R.K Road, 1 No Checkpost, Rangpur-5400',
  logo: '/all_logo.png',
  cover: '/images/brand/cover.jpeg',
  hero: '/images/brand/lab.webp',
}

export const categories = [
  {
    name: 'Laboratory Analyzers', slug: 'laboratory-analyzers',
    description: 'Biochemistry, hematology and immunoassay systems.',
    image: '/images/products/biochemistry-analyzer.jpeg',
  },
  {
    name: 'Laboratory Equipment & Machines', slug: 'laboratory-equipment-machines',
    description: 'Microscopes, centrifuges and PCR machines.',
    image: '/images/products/microscope.jpeg',
  },
  {
    name: 'Reagents & Other Products', slug: 'reagents-other-products',
    description: 'Reagents, cold storage and water purification.',
    image: '/images/products/laboratory-reagents.jpeg',
  },
].map((category, sortOrder) => ({ ...category, sortOrder, isActive: true, showInMenu: true, showInHome: true }))

export const hero = {
  title: 'Laboratory equipment & reagents',
  subtitle: 'Find analyzers, instruments and supplies for your hospital, diagnostic center or research lab.',
  desktopImage: orbit.hero, mobileImage: orbit.hero,
  ctaText: 'Browse products', ctaLink: '/products', location: 'hero',
}

export const policies = [
  {
    slug: 'about', title: 'About Orbit Healthcare',
    content: `<p>Orbit Healthcare is based in Rangpur, Bangladesh. We supply laboratory equipment and reagents for hospitals, diagnostic centers and research institutions.</p>
      <h2>What we supply</h2><p>Our catalog includes clinical analyzers, microscopes, centrifuges, PCR machines, reagents, laboratory refrigeration and water purification systems.</p>
      <h2>Planning a purchase</h2><p>Tell us the products, quantities and delivery location you have in mind. We can discuss available models, compatible supplies and the scope of your quotation.</p>`,
  },
  {
    slug: 'quality-promise', title: 'Product information & support',
    content: `<h2>Before you order</h2><p>Product images illustrate the equipment category. Ask for a written model specification, included accessories and warranty details before confirming your order.</p>
      <h2>Reagents and supplies</h2><p>Share the instrument model and required pack size so we can check compatibility and availability. Confirm the lot, expiry date and storage requirements on receipt.</p>
      <h2>Service requests</h2><p>Include your order number, model and serial number when requesting support. Installation, training and service coverage depend on the agreed quotation.</p>`,
  },
  {
    slug: 'delivery-policy', title: 'Delivery & installation',
    content: `<h2>Delivery arrangements</h2><p>For quoted products, we confirm availability, delivery charges and an estimated dispatch date with your institution before the order is finalized. For online purchases, check the delivery method and charges at checkout.</p>
      <h2>Receiving equipment</h2><p>Tell us about access restrictions and any special delivery requirements. Please check the package and accessories against your order and report damage promptly.</p>
      <h2>Installation</h2><p>Ask us to include site preparation, installation or training in the quotation if you need them.</p>`,
  },
  {
    slug: 'return-policy', title: 'Returns & service',
    content: `<h2>Incorrect or damaged items</h2><p>Contact us promptly with your order number, a description of the issue and photos of the packaging. Keep the item and all accessories in their original packaging until we confirm the next steps.</p>
      <h2>Return assessment</h2><p>Eligibility depends on the product, condition and agreed supply terms. Opened consumables, temperature-sensitive items and special orders require individual review. Please contact us before sending anything back.</p>
      <h2>Resolution</h2><p>We will discuss repair, replacement or refund options after reviewing the issue and any applicable warranty.</p>`,
  },
  {
    slug: 'terms', title: 'Terms of sale',
    content: `<h2>Quotations</h2><p>A request for pricing is an inquiry. Please confirm the model, quantity, accessories, price in BDT and validity period on the written quotation before ordering.</p>
      <h2>Online purchases</h2><p>Check your order details and contact information before checkout. We may contact you to confirm stock, payment and delivery arrangements.</p>
      <h2>Product use</h2><p>Catalog descriptions provide general product information. Refer to the manufacturer’s documentation for the specific model and intended use.</p>`,
  },
  {
    slug: 'privacy', title: 'Privacy policy',
    content: `<h2>Information we collect</h2><p>We collect the contact details and messages you submit, along with account, shipping and order information needed to process purchases. Please leave patient names, test results and other sensitive medical information out of inquiries.</p>
      <h2>How information is used</h2><p>We use these details to respond to inquiries, process payments and arrange delivery or service. Relevant information may be shared with payment and delivery providers.</p>
      <h2>Browser storage</h2><p>Cookies and local storage help maintain your sign-in, cart, saved products and recent searches. Contact us if you need to review or correct your information.</p>`,
  },
]

export const siteConfigs = [
  ['site_name', orbit.name], ['tagline', orbit.tagline], ['description', orbit.description],
  ['logo', orbit.logo, 'general', 'image'], ['favicon', '/favicon.png', 'general', 'image'],
  ['currency', 'BDT'], ['currency_symbol', '৳'], ['phone', orbit.phone, 'contact'],
  ['address', orbit.address, 'contact'], ['email', '', 'contact'],
  ['default_meta_title', orbit.title, 'seo'], ['default_meta_description', orbit.description, 'seo'],
  ['primary_color', '#007960', 'appearance'], ['secondary_color', '#113c3b', 'appearance'],
  ['accent_color', '#e4f6f1', 'appearance'], ['announcement_enabled', 'false', 'appearance', 'boolean'],
  ['free_delivery_min', '500', 'shipping', 'number'], ['delivery_charge', '60', 'shipping', 'number'],
  ['express_delivery_charge', '120', 'shipping', 'number'], ['cod_enabled', 'true', 'payment', 'boolean'],
  ['enableOnlinePayment', 'false', 'payment', 'boolean'],
].map(([key, value, group = 'general', type = 'text']) => ({ key, value, group, type }))
