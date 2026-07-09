// Shared brand database used by the BOQ Generator and the Proposal Engine.
// When adding a new brand, place it under the right category and tier.

export interface BrandInfo {
  name: string;
  country: string;
  tier: string;
  logo: string;
}

// Generates a clean avatar with brand initials as a fallback when a real logo is missing.
export const getBrandLogo = (name: string) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=f0fdf4&color=2BA774&font-size=0.33&bold=true&rounded=true&size=128`;

export const BRAND_DB = {
  panels: [
    // ── Tier 1 (Top Indian Manufacturers) ──
    { name: 'Waaree', country: 'India', tier: 'Tier 1', logo: 'https://i.pinimg.com/736x/c1/45/fb/c145fb77e37a599d2eb2c67a37fa9dc6.jpg' },
    { name: 'Adani Solar', country: 'India', tier: 'Tier 1', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e4/Adani_2012_logo.png/1280px-Adani_2012_logo.png' },
    { name: 'Vikram Solar', country: 'India', tier: 'Tier 1', logo: 'https://upload.wikimedia.org/wikipedia/en/thumb/7/76/Vikram_Solar_logo.svg/1280px-Vikram_Solar_logo.svg.png' },
    { name: 'Tata Power Solar', country: 'India', tier: 'Tier 1', logo: 'https://companieslogo.com/img/orig/TATA-3765e648.png' },
    { name: 'RenewSys', country: 'India', tier: 'Tier 1', logo: 'https://static.wixstatic.com/media/f74449_5017bc5aa8ff45f88cc12932a61eb72b~mv2_d_4465_2411_s_4_2.png' },
    // ── Emerging (Fast-Growing Indian Brands) ──
    { name: 'Goldi Solar', country: 'India', tier: 'Emerging', logo: 'https://images.crunchbase.com/image/upload/c_pad,f_auto,q_auto:eco,dpr_1/x0avupkvp7iwzajf2jbb' },
    { name: 'Premier Energies', country: 'India', tier: 'Emerging', logo: 'https://www.premierenergies.com/static/media/ftrlogo.989a9157a4e3bafc285b.png' },
    { name: 'Saatvik Solar', country: 'India', tier: 'Emerging', logo: 'https://cdn.brandfetch.io/idZt5XsSdP/w/2048/h/2048/theme/dark/icon.jpeg' },
    { name: 'Emmvee Solar', country: 'India', tier: 'Emerging', logo: getBrandLogo('Emmvee') },
    { name: 'Rayzon Solar', country: 'India', tier: 'Emerging', logo: 'https://rayzonsolar.com/img/rayzon-solar-logo-teal.png' },
    { name: 'Navitas Solar', country: 'India', tier: 'Emerging', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=100068872770231' },
    { name: 'Bluebird Solar', country: 'India', tier: 'Emerging', logo: 'https://www.electronicsforyou.biz/wp-content/uploads/2024/01/Bluebird-Solar-Logo-1.png' },
    { name: 'Jakson Solar', country: 'India', tier: 'Emerging', logo: 'https://www.jakson.com/wp-content/uploads/2024/12/colour-logo-png-01.png' },
    // ── Budget (Value Brands) ──
    { name: 'Loom Solar', country: 'India', tier: 'Budget', logo: 'https://yt3.googleusercontent.com/Rr3VmDFvxKUH2yevatThzP31GuZbgM0wF6OVwVNIpNCMeunFIK_zJZZidPj_oZRd77udQjgB=s900-c-k-c0x00ffffff-no-rj' },
    { name: 'UTL Solar', country: 'India', tier: 'Budget', logo: 'https://images.seeklogo.com/logo-png/62/1/utl-solar-logo-png_seeklogo-623475.png' },
    { name: 'Microtek Solar', country: 'India', tier: 'Budget', logo: 'https://storage.googleapis.com/pitchonnet-news-photo/news-photo/34736.New-Project---2024-04-18T201527.119.jpg' },
    { name: 'Servotech Solar', country: 'India', tier: 'Budget', logo: 'https://shop.servotech.in/cdn/shop/files/Servotech-Logo-1.png?height=628&pad_color=ffffff&v=1695792330&width=1200' },
    { name: 'Eastman Solar', country: 'India', tier: 'Budget', logo: 'https://www.eastmanworld.com/themes/custom/emdubai/images/logo.svg' },
    // ── Economy (Entry Level) ──
    { name: 'Solex Energy', country: 'India', tier: 'Economy', logo: 'https://solex.in/wp-content/uploads/2024/09/Solex_Logo_Orange.svg' },
    { name: 'Kosol Energy', country: 'India', tier: 'Economy', logo: 'https://kosolenergie.com/frontend/assets/img/kosol-logo-b.svg' },
    { name: 'INA Solar', country: 'India', tier: 'Economy', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=905339444931247' },
    { name: 'Websol Energy', country: 'India', tier: 'Economy', logo: getBrandLogo('Websol') },
    { name: 'Titan Energy', country: 'India', tier: 'Economy', logo: getBrandLogo('Titan Energy') },
  ],
  inverters: [
    { name: 'Sungrow', country: 'China', tier: 'Tier 1', logo: 'https://energypeople.com.au/wp-content/uploads/2022/09/sungrow-logo-1024x133.png' },
    { name: 'Huawei', country: 'China', tier: 'Tier 1', logo: 'https://www.jvectors.com/upload/photos/2023/07/DKlewKDxQyHm4vhMLEvZ_15_93e39b14d71677265b20fd761feb2b25_jvectors.webp?updated=1' },
    { name: 'Fronius', country: 'Austria', tier: 'Tier 1', logo: 'https://upload.wikimedia.org/wikipedia/commons/2/2e/Fronius-logo.png' },
    { name: 'SMA', country: 'Germany', tier: 'Tier 1', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f8/Logo_SMA.svg/3840px-Logo_SMA.svg.png' },
    { name: 'Solis', country: 'China', tier: 'Tier 1', logo: 'https://enpossibilities.com/assets/images/solis-logo-1.png' },
    { name: 'Index', country: 'India', tier: 'Standard', logo: 'https://www.invt.com/uploads/img1/20230911/64feb1511b70c.png' },
    { name: 'Delta Electronics', country: 'Taiwan', tier: 'Tier 1', logo: 'https://www.nicepng.com/png/full/77-773985_delta-electronics-delta-solar-logo.png' },
    { name: 'Fimer Inverter', country: 'Italy', tier: 'Tier 1', logo: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/ABB_logo.svg/960px-ABB_logo.svg.png?_=20181028032939' },
    { name: 'Sineng', country: 'China', tier: 'Tier 1', logo: 'https://us.si-neng.com/Public/Uploads/uploadfile/images/20231205/caiseLogo.png' },
    { name: 'SolarEdge', country: 'Israel', tier: 'Tier 1', logo: 'https://companieslogo.com/img/orig/SEDG-aa5a674d.png?t=1720244493' },
    { name: 'Growatt', country: 'China', tier: 'Tier 1', logo: 'https://www.pv-magazine.com/wp-content/uploads/2022/06/Growatt-logo-new-GB-600x184.png' },
    { name: 'GoodWe', country: 'China', tier: 'Tier 1', logo: 'https://img-cdn.publive.online/fit-in/640x430/filters:format(webp)/saur-energy/media/post_attachments/2022/03/goodwe.jpg' },
    { name: 'Deye', country: 'China', tier: 'Tier 1', logo: 'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRKJ6HqKyHlRG-8txvToAv7SPFsp_kBskfAAQ&s' },
    { name: 'Vsole', country: 'India', tier: 'Tier 1', logo: 'https://www.vsolesolar.com/wp-content/uploads/2025/03/Vsole-Solar-Logo-Color.svg' },
    { name: 'Sofar Energy', country: 'China', tier: 'Tier 1', logo: 'https://img.brandfetch.com/idA_I_p5uE/theme/dark/logo.png' },
    { name: 'Hitachi Hi-Rel', country: 'Japan', tier: 'Tier 1', logo: 'https://www.hitachi-hirel.com/image/en/logo.png' },
    { name: 'Statcon', country: 'India', tier: 'Standard', logo: 'https://www.energiaa.in/wp-content/uploads/2024/02/Statcon-Energiaa-logo_10SEP2023.png' },
    { name: 'Gronsol', country: 'India', tier: 'Standard', logo: 'https://media.licdn.com/dms/image/v2/D4D12AQFFsWPqxowCkA/article-inline_image-shrink_400_744/article-inline_image-shrink_400_744/0/1736486217583?e=2147483647&v=beta&t=ulIUhaSEeRFWdGUNKygh32TXlMwFqrpVz2Zz_Ie1F4Y' },
    { name: 'EVVO Solar', country: 'India', tier: 'Standard', logo: 'https://i.tracxn.com/logo/company/evv_75fb4835-9251-4b77-b4a4-681c6971cb95.png' },
    { name: 'Qbits Solar', country: 'India', tier: 'Standard', logo: 'https://qbitsenergy.com/wp-content/uploads/2025/10/unnamed.png' },
    { name: 'Ksquare Energy', country: 'India', tier: 'Standard', logo: 'https://ksquareenergy.co.in/images/ksquareenergy.png' },
    { name: 'Solaryaan', country: 'India', tier: 'Standard', logo: 'https://solarearth.in/wp-content/uploads/2024/08/7.png' },
    { name: 'Xwatt', country: 'India', tier: 'Standard', logo: 'https://solartrade.s3.ap-south-1.amazonaws.com/media/img/lg/224e5551-c823-4255-8582-0e2444fe262d' },
    { name: 'Ksolar', country: 'India', tier: 'Standard', logo: 'https://www.ksolare.com/wp-content/uploads/2023/10/LOGO_page-0001.jpg' },
    { name: 'Polycab', country: 'India', tier: 'Standard', logo: 'https://static.wixstatic.com/media/78663d_378a8a4925084c029cc420095ed30c3f~mv2.jpg/v1/fill/w_1000,h_398,al_c,q_90/file.jpg' },
    { name: 'PvBlink', country: 'India', tier: 'Standard', logo: 'https://www.pvblink.com/assets/images/Logo.svg' },
    { name: 'Tata Power Solar Inverters', country: 'India', tier: 'Standard', logo: 'https://www.tatapowersolar.com/wp-content/uploads/2018/02/05124808/TPS-Logo-Print.jpg' },
    { name: 'Enertech', country: 'India', tier: 'Standard', logo: 'https://enertechups.com/wp-content/uploads/2022/10/Logo1-removebg-preview.png' },
    { name: 'Su-vastika', country: 'India', tier: 'Standard', logo: 'https://cdn.enfsolar.com/ID/logo/649c0613a56ed.png?v=1' },
    { name: 'Waaree Inverters', country: 'India', tier: 'Standard', logo: 'https://mma.prnewswire.com/media/1197503/Waaree_Logo.jpg?p=twitter' },
    { name: 'Luminous', country: 'India', tier: 'Standard', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=100064824843287' },
    { name: 'Su-Kam', country: 'India', tier: 'Standard', logo: 'https://upload.wikimedia.org/wikipedia/commons/c/c7/Logo_of_Su-Kam.jpg' },
    { name: 'Exide', country: 'India', tier: 'Standard', logo: 'https://docs.exideindustries.com/pdf/logo-jpg-hi-resolution.jpg' },
    { name: 'Anchor', country: 'India', tier: 'Standard', logo: 'https://apollouniverse.com/cdn/shop/collections/Untitled_design.png?v=1639842974&width=2000' },
    { name: 'Havells', country: 'India', tier: 'Standard', logo: 'https://ornatesolar.com/wp-content/uploads/2022/04/Havells-Solar.webp' },
    { name: 'Microtek', country: 'India', tier: 'Standard', logo: getBrandLogo('Microtek') },
  ],
  cables: [
    // ── Premium ──
    { name: 'Polycab', country: 'India', tier: 'Premium', logo: 'https://www.wirecable.in/wp-content/uploads/2023/09/polycab-logo.jpg' },
    { name: 'KEI', country: 'India', tier: 'Premium', logo: 'https://companieslogo.com/img/orig/KEI.NS_BIG-58ea4e61.png?t=1723784396' },
    { name: 'Havells', country: 'India', tier: 'Premium', logo: 'https://upload.wikimedia.org/wikipedia/commons/5/57/Havells_Logo.svg' },
    { name: 'RR Kabel', country: 'India', tier: 'Premium', logo: 'https://5.imimg.com/data5/SELLER/Default/2022/10/QC/DA/PC/9072824/rr-solar-dc-cable.png' },
    { name: 'Finolex', country: 'India', tier: 'Premium', logo: 'https://www.finolex.com/UploadedImages/Finolex-Cables-Limited-4-Colour-Logo.jpg' },
    { name: 'LAPP', country: 'Global', tier: 'Premium', logo: 'https://www.tritec-energy.com/wp-content/uploads/2020/05/lapp.png' },
    // ── Mid-Range ──
    { name: 'Anchor', country: 'India', tier: 'Mid-Range', logo: getBrandLogo('Anchor') },
    { name: 'V-Guard', country: 'India', tier: 'Mid-Range', logo: getBrandLogo('V-Guard') },
    { name: 'Syska', country: 'India', tier: 'Mid-Range', logo: 'https://mccoymart.com/post/wp-content/webp-express/webp-images/uploads/syska-wires1.jpg.webp' },
    { name: 'Gloster', country: 'India', tier: 'Mid-Range', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=100083776315662' },
    { name: 'Universal Cables', country: 'India', tier: 'Mid-Range', logo: getBrandLogo('Universal') },
    { name: 'Plaza Cables', country: 'India', tier: 'Mid-Range', logo: getBrandLogo('Plaza') },
    // ── Standard ──
    { name: 'Siechem', country: 'India', tier: 'Standard', logo: getBrandLogo('Siechem') },
    { name: 'Dynamic Cables', country: 'India', tier: 'Standard', logo: getBrandLogo('Dynamic') },
    { name: 'Gupta Power', country: 'India', tier: 'Standard', logo: getBrandLogo('Gupta Power') },
    { name: 'Gemscab', country: 'India', tier: 'Standard', logo: getBrandLogo('Gemscab') },
    // ── Economy / Local ──
    { name: 'DCW Cables', country: 'India', tier: 'Economy', logo: getBrandLogo('DCW Cables') },
    { name: 'Paras Wires', country: 'India', tier: 'Economy', logo: getBrandLogo('Paras Wires') },
    { name: 'Local Vendor', country: 'India', tier: 'Economy', logo: getBrandLogo('Local Vendor') },
  ],
  bos: [
    // ── Global OEMs (Premium) ──
    { name: 'L&T', country: 'India', tier: 'Premium', logo: 'https://ipfonline.com/assets/uploads/s3/data/industry_updates/news/f47537bef826abe4582fe27560baccc9.png' },
    { name: 'Schneider Electric', country: 'Global', tier: 'Premium', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=100063680133586' },
    { name: 'ABB', country: 'Global', tier: 'Premium', logo: 'http://www.sunmadesolar.lk/wp-content/uploads/2018/05/ABB-Logo.jpg' },
    { name: 'Siemens', country: 'Global', tier: 'Premium', logo: 'https://solarbuildermag.com/wp-content/uploads/2011/12/siemenslogo.jpg' },
    { name: 'Legrand', country: 'Global', tier: 'Premium', logo: 'https://1000logos.net/wp-content/uploads/2020/08/Legrand-Logo.png' },
    // ── National OEMs (Standard) ──
    { name: 'Havells', country: 'India', tier: 'Standard', logo: 'https://e7.pngegg.com/pngimages/680/167/png-clipart-havells-logo-havell-s-electrical-shop-havells-logo-company-krrish-text-carnivoran.png' },
    { name: 'Elmex', country: 'India', tier: 'Standard', logo: 'https://www.elmex.net/storage/setting/logo/elemex.png' },
    { name: 'HPL Electric', country: 'India', tier: 'Standard', logo: getBrandLogo('HPL Electric') },
    { name: 'BCH Electric', country: 'India', tier: 'Standard', logo: getBrandLogo('BCH Electric') },
    { name: 'C&S Electric', country: 'India', tier: 'Standard', logo: getBrandLogo('C&S Electric') },
    { name: 'IndoAsian', country: 'India', tier: 'Standard', logo: getBrandLogo('IndoAsian') },
    { name: 'Standard Electricals', country: 'India', tier: 'Standard', logo: getBrandLogo('Standard Electricals') },
    // ── Solar Specific Integrators ──
    { name: 'Statcon', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Statcon') },
    { name: 'Sungrow', country: 'China', tier: 'Solar-Specific', logo: getBrandLogo('Sungrow') },
    { name: 'SolarEdge', country: 'Israel', tier: 'Solar-Specific', logo: getBrandLogo('SolarEdge') },
    { name: 'Elmex', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Elmex') },
    // ── Custom Built & Local ──
    { name: 'Custom Built (EPC)', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Custom Built') },
    { name: 'Shreeji Panels', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Shreeji Panels') },
    { name: 'Gujarat Fabrication', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Gujarat Fab') },
    { name: 'Local Vendor', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Local Vendor') },
    { name: 'Custom Built ACDB/DCDB (As per project requirement)', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Custom') },
  ],
  structures: [
    // ── Premium Steel (Major Brands) ──
    { name: 'Tata Structura', country: 'India', tier: 'Premium Steel', logo: 'https://www.tatapowersolar.com/wp-content/uploads/2018/02/05124808/TPS-Logo-Print.jpg' },
    { name: 'JSW Steel', country: 'India', tier: 'Premium Steel', logo: 'https://img-cdn.publive.online/fit-in/640x430/filters:format(webp)/saur-energy/media/post_attachments/2017/07/JSW.jpg' },
    { name: 'Apollo Tubes', country: 'India', tier: 'Premium Steel', logo: 'https://d199amilqw5tyr.cloudfront.net/wp-content/uploads/2024/10/aplapollo-logo-A9E0FB7F05-seeklogo.com_.png' },
    { name: 'Jindal Steel', country: 'India', tier: 'Premium Steel', logo: 'https://img-cdn.publive.online/fit-in/1200x675/saur-energy/media/post_attachments/2022/11/front-7.png' },
    { name: 'SAIL', country: 'India', tier: 'Premium Steel', logo: getBrandLogo('SAIL') },
    { name: 'Hindustan Steel', country: 'India', tier: 'Premium Steel', logo: 'https://lookaside.fbsbx.com/lookaside/crawler/media/?media_id=867654540028169' },
    { name: 'Kirloskar Structure', country: 'India', tier: 'Premium Steel', logo: 'https://kirloskar.com/img/KIRLOSKAR%20SAFE%20SPACE%20LOGO-01.jpg' },
    { name: 'AMNS India', country: 'India', tier: 'Premium Steel', logo: 'https://img.autocarpro.in/autocarpro/13654ff5-1f10-47cd-94e4-a8bb5aa02f08_AMNS-India-logo01-_2_.jpg?w=735&h=490&q=80' },
    // ── Mid-Range Steel ──
    { name: 'Surya Roshni', country: 'India', tier: 'Mid-Range Steel', logo: getBrandLogo('Surya Roshni') },
    { name: 'Rathi Steel', country: 'India', tier: 'Mid-Range Steel', logo: getBrandLogo('Rathi Steel') },
    { name: 'Zenith Steel', country: 'India', tier: 'Mid-Range Steel', logo: getBrandLogo('Zenith Steel') },
    { name: 'Maharashtra Seamless', country: 'India', tier: 'Mid-Range Steel', logo: getBrandLogo('Maharashtra Seamless') },
    { name: 'ISMT', country: 'India', tier: 'Mid-Range Steel', logo: getBrandLogo('ISMT') },
    // ── Solar-Specific Structures ──
    { name: 'Strolar', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Strolar') },
    { name: 'Pennar Industries', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Pennar Industries') },
    { name: 'Valmont Solar', country: 'Global', tier: 'Solar-Specific', logo: getBrandLogo('Valmont Solar') },
    { name: 'Ganges Internationale', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Ganges Internationale') },
    { name: 'Kirloskar Structures', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Kirloskar') },
    { name: 'Mahindra Susten', country: 'India', tier: 'Solar-Specific', logo: getBrandLogo('Mahindra Susten') },
    // ── Aluminium ──
    { name: 'Hindalco', country: 'India', tier: 'Aluminium', logo: getBrandLogo('Hindalco') },
    { name: 'Jindal Aluminium', country: 'India', tier: 'Aluminium', logo: getBrandLogo('Jindal Aluminium') },
    { name: 'Banco Aluminium', country: 'India', tier: 'Aluminium', logo: getBrandLogo('Banco Aluminium') },
    // ── Custom Fabrication ──
    { name: 'Local Fabrication', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Local Fab') },
    { name: 'Metfab Engineers', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Metfab') },
    { name: 'Precision Metals', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Precision Metals') },
    { name: 'Shreeji Engineering', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Shreeji') },
    { name: 'Custom Fabrication (Local Vendor)', country: 'India', tier: 'Custom Fabrication', logo: getBrandLogo('Custom') },
  ],
} as const satisfies Record<string, BrandInfo[]>;

export type BrandCategory = keyof typeof BRAND_DB;

// Many brand logos live on CDNs that don't send `Access-Control-Allow-Origin`,
// which breaks both `<img crossOrigin="anonymous">` on screen and html2canvas
// when generating the PDF. We proxy through images.weserv.nl, which always
// sends CORS headers and lets us normalise to a PNG of fixed size.
export function withCorsProxy(url: string): string {
  if (!url) return url;
  // Local files and data/blob URLs already work without CORS.
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/')) return url;
  // weserv prefers the URL with the protocol stripped.
  const stripped = url.replace(/^https?:\/\//, '');
  return `https://images.weserv.nl/?url=${encodeURIComponent(stripped)}&output=png&w=128&h=128&fit=contain&we`;
}

// Look up a brand across every category by name (case-insensitive).
// Returns the first match or null when the value is a custom/unknown brand.
export function findBrandByName(name: string): BrandInfo | null {
  if (!name) return null;
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  for (const list of Object.values(BRAND_DB) as BrandInfo[][]) {
    const hit = list.find((b) => b.name.toLowerCase() === needle);
    if (hit) return hit;
  }
  return null;
}

// Map BOQ row categories to brand DB keys. Handles both the legacy category
// labels (Modules / Inverter / Cables / Structure / Protection) and the new
// first-class BOQ module's richer taxonomy (Solar Modules / Inverters / …).
export function getBrandsForBoqCategory(category: string): BrandInfo[] {
  switch (category) {
    // Modules
    case 'Modules':
    case 'Solar Modules':
      return BRAND_DB.panels;
    // Inverters
    case 'Inverter':
    case 'Inverters':
      return BRAND_DB.inverters;
    // Cabling
    case 'Cables':
    case 'DC Cables':
    case 'AC Cables':
      return BRAND_DB.cables;
    // Mounting structure
    case 'Structure':
    case 'Mounting Structure':
      return BRAND_DB.structures;
    // Balance-of-system / protection / electrical
    case 'Protection':
    case 'DCDB':
    case 'ACDB':
    case 'Earthing Materials':
    case 'Lightning Protection':
    case 'Junction Boxes':
    case 'Connectors (MC4)':
    case 'Conduits & Cable Trays':
    case 'Fasteners & Hardware':
    case 'Monitoring System':
    case 'Net Metering Materials':
    case 'Safety Equipment':
    case 'Installation Consumables':
      return BRAND_DB.bos;
    default:
      // Custom rows: offer the union of every brand so EPC can pick anything or type a custom name.
      return [
        ...BRAND_DB.panels,
        ...BRAND_DB.inverters,
        ...BRAND_DB.cables,
        ...BRAND_DB.structures,
        ...BRAND_DB.bos,
      ];
  }
}
