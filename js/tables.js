/**
 * Code tables for CIN decoding. Data only, no logic.
 * Sources and confidence levels are recorded in README.md ("Code tables").
 * MCA publishes no single consolidated table, so entries that are disputed or
 * recently introduced carry a `note` that the interface shows to the user.
 */
(function (root) {
  'use strict';

  // ---- State / Registrar codes (characters 7-8) ---------------------------
  const s = (name, extra) => Object.assign({ name }, extra);
  const NEW_2026 = (name, roc) => s(name, {
    note: `Code of the ${roc} registrar, one of the offices operating from 16 February 2026.`,
    since: 2026,
  });
  const LEGACY = (name, now) => s(name, { note: `Older code. Newer CINs use ${now}.` });

  const STATES = {
    AN: s('Andaman and Nicobar Islands'), AP: s('Andhra Pradesh'), AR: s('Arunachal Pradesh'),
    AS: s('Assam'), BR: s('Bihar'), CH: s('Chandigarh'), CT: s('Chhattisgarh'),
    DD: s('Daman and Diu'), DL: s('Delhi'), DN: s('Dadra and Nagar Haveli'), GA: s('Goa'),
    GJ: s('Gujarat'), HP: s('Himachal Pradesh'), HR: s('Haryana'), JH: s('Jharkhand'),
    JK: s('Jammu and Kashmir'), KA: s('Karnataka'), KL: s('Kerala'), LD: s('Lakshadweep'),
    LH: s('Ladakh'), MH: s('Maharashtra'), ML: s('Meghalaya'), MN: s('Manipur'),
    MP: s('Madhya Pradesh'), MZ: s('Mizoram'), NL: s('Nagaland'), OD: s('Odisha'),
    OR: LEGACY('Odisha', 'OD'), PB: s('Punjab'), PY: s('Puducherry'), RJ: s('Rajasthan'),
    SK: s('Sikkim'), TG: LEGACY('Telangana', 'TS'), TN: s('Tamil Nadu'), TR: s('Tripura'),
    TS: s('Telangana'), UP: s('Uttar Pradesh'), UR: LEGACY('Uttarakhand', 'UT'),
    UT: s('Uttarakhand'), WB: s('West Bengal'),
    // Registrar-office codes that are not state abbreviations
    PN: s('Maharashtra', { note: 'Code of the Pune registrar.' }),
    TZ: s('Tamil Nadu', { note: 'Code of the Coimbatore registrar.' }),
    DC: NEW_2026('Delhi', 'Delhi-II'),
    UW: NEW_2026('Uttar Pradesh', 'Uttar Pradesh-II (Noida)'),
    MR: NEW_2026('Maharashtra', 'Mumbai-II (Navi Mumbai)'),
    ME: NEW_2026('Maharashtra', 'Nagpur'),
    WR: NEW_2026('West Bengal', 'Kolkata-II'),
  };

  // Common mistakes: rejected, but with a helpful pointer.
  const STATE_HINTS = {
    CG: 'CINs use CT for Chhattisgarh.',
    LA: 'CINs use LH for Ladakh.',
    UK: 'CINs use UT (older: UR) for Uttarakhand.',
    MB: 'Mumbai companies use MH (or MR for the Mumbai-II registrar).',
  };

  // ---- Company category codes (characters 13-15) --------------------------
  // cls: 'Public' | 'Private' | 'OPC' | null (the code does not say)
  const c = (label, cls, extra) => Object.assign({ label, cls }, extra);
  const OWNERSHIP = {
    PLC: c('Public limited company', 'Public'),
    PTC: c('Private limited company', 'Private'),
    OPC: c('One Person Company', 'OPC'),
    GOI: c('Government company (Government of India)', null, { government: 'Central' }),
    SGC: c('Government company (State Government)', null, { government: 'State' }),
    FTC: c('Private subsidiary of a foreign company', 'Private', {
      foreign: true,
      note: 'FTC marks an Indian-incorporated subsidiary of a foreign company. A foreign company itself registers under an FCRN, not a CIN.',
    }),
    FLC: c('FLC category (public limited)', 'Public', {
      note: 'Sources disagree: FLC is described both as a financial lease company and as a public subsidiary of a foreign company. Check MCA master data.',
    }),
    NPL: c('Not-for-profit company (Section 8, formerly Section 25)', null),
    GAP: c('Association company, public (GAP)', 'Public', {
      note: 'GAP is described as a general association or guarantee company. Check MCA master data for the exact liability structure.',
    }),
    GAT: c('Association company, private (GAT)', 'Private', {
      note: 'GAT is described as a general association or guarantee company. Check MCA master data for the exact liability structure.',
    }),
    ULL: c('Public company with unlimited liability', 'Public'),
    ULT: c('Private company with unlimited liability', 'Private'),
  };

  // ---- Industry divisions (characters 2-3 of the industry code) -----------
  // CINs carry the NIC edition in force when the number was issued, and the
  // string does not say which. Both editions are therefore listed.
  function expand(spec) {
    const out = {};
    for (const [range, label] of spec) {
      const [a, b] = range.split('-').map(Number);
      for (let n = a; n <= (b || a); n++) out[String(n).padStart(2, '0')] = label;
    }
    return out;
  }

  const NIC2004 = expand([
    ['1', 'Agriculture and hunting'], ['2', 'Forestry and logging'], ['5', 'Fishing'],
    ['10', 'Coal and lignite mining'], ['11', 'Crude petroleum and natural gas'], ['12', 'Uranium and thorium mining'],
    ['13', 'Metal ore mining'], ['14', 'Other mining and quarrying'], ['15', 'Food and beverages'],
    ['16', 'Tobacco products'], ['17', 'Textiles'], ['18', 'Wearing apparel'], ['19', 'Leather and footwear'],
    ['20', 'Wood products'], ['21', 'Paper products'], ['22', 'Publishing and printing'],
    ['23', 'Coke and refined petroleum'], ['24', 'Chemicals'], ['25', 'Rubber and plastics'],
    ['26', 'Non-metallic mineral products'], ['27', 'Basic metals'], ['28', 'Fabricated metal products'],
    ['29', 'Machinery and equipment'], ['30', 'Office and computing machinery'], ['31', 'Electrical machinery'],
    ['32', 'Radio, TV and communication equipment'], ['33', 'Medical and precision instruments'],
    ['34', 'Motor vehicles and trailers'], ['35', 'Other transport equipment'], ['36', 'Furniture and other manufacturing'],
    ['37', 'Recycling'], ['40', 'Electricity, gas and steam'], ['41', 'Water supply'], ['45', 'Construction'],
    ['50', 'Motor vehicle sale and repair'], ['51', 'Wholesale trade'], ['52', 'Retail trade'],
    ['55', 'Hotels and restaurants'], ['60', 'Land transport'], ['61', 'Water transport'], ['62', 'Air transport'],
    ['63', 'Transport support and travel agencies'], ['64', 'Post and telecommunications'],
    ['65', 'Financial intermediation'], ['66', 'Insurance and pensions'], ['67', 'Auxiliary financial services'],
    ['70', 'Real estate'], ['71', 'Renting of machinery and equipment'], ['72', 'Computer and related activities'],
    ['73', 'Research and development'], ['74', 'Other business activities'], ['75', 'Public administration and defence'],
    ['80', 'Education'], ['85', 'Health and social work'], ['90', 'Sewage and refuse disposal'],
    ['91', 'Membership organisations'], ['92', 'Recreation, culture and sport'], ['93', 'Other services'],
    ['95', 'Households as employers'], ['96', 'Household goods production'], ['97', 'Household services production'],
    ['99', 'Extraterritorial bodies'],
  ]);

  const NIC2008 = expand([
    ['1', 'Crop and animal production'], ['2', 'Forestry and logging'], ['3', 'Fishing and aquaculture'],
    ['5', 'Coal and lignite mining'], ['6', 'Crude petroleum and natural gas'], ['7', 'Metal ore mining'],
    ['8', 'Other mining and quarrying'], ['9', 'Mining support services'], ['10', 'Food products'],
    ['11', 'Beverages'], ['12', 'Tobacco products'], ['13', 'Textiles'], ['14', 'Wearing apparel'],
    ['15', 'Leather products'], ['16', 'Wood products'], ['17', 'Paper products'], ['18', 'Printing'],
    ['19', 'Coke and refined petroleum'], ['20', 'Chemicals'], ['21', 'Pharmaceuticals'],
    ['22', 'Rubber and plastics'], ['23', 'Non-metallic mineral products'], ['24', 'Basic metals'],
    ['25', 'Fabricated metal products'], ['26', 'Computer, electronic and optical products'],
    ['27', 'Electrical equipment'], ['28', 'Machinery and equipment'], ['29', 'Motor vehicles and trailers'],
    ['30', 'Other transport equipment'], ['31', 'Furniture'], ['32', 'Other manufacturing'],
    ['33', 'Repair and installation of machinery'], ['35', 'Electricity, gas and steam'], ['36', 'Water supply'],
    ['37', 'Sewerage'], ['38', 'Waste management'], ['39', 'Remediation'], ['41', 'Construction of buildings'],
    ['42', 'Civil engineering'], ['43', 'Specialised construction'], ['45', 'Motor vehicle sale and repair'],
    ['46', 'Wholesale trade'], ['47', 'Retail trade'], ['49', 'Land transport'], ['50', 'Water transport'],
    ['51', 'Air transport'], ['52', 'Warehousing and transport support'], ['53', 'Postal and courier'],
    ['55', 'Accommodation'], ['56', 'Food and beverage service'], ['58', 'Publishing'],
    ['59', 'Film, video and sound production'], ['60', 'Broadcasting'], ['61', 'Telecommunications'],
    ['62', 'Computer programming and consultancy'], ['63', 'Information services'], ['64', 'Financial services'],
    ['65', 'Insurance and pensions'], ['66', 'Auxiliary financial services'], ['68', 'Real estate'],
    ['69', 'Legal and accounting'], ['70', 'Head offices and management consultancy'],
    ['71', 'Architecture and engineering'], ['72', 'Scientific research'], ['73', 'Advertising and market research'],
    ['74', 'Other professional activities'], ['75', 'Veterinary'], ['77', 'Rental and leasing'],
    ['78', 'Employment activities'], ['79', 'Travel and tour operators'], ['80', 'Security and investigation'],
    ['81', 'Building and landscape services'], ['82', 'Office and business support'],
    ['84', 'Public administration and defence'], ['85', 'Education'], ['86', 'Human health'],
    ['87', 'Residential care'], ['88', 'Social work'], ['90', 'Arts and entertainment'],
    ['91', 'Libraries, museums and culture'], ['92', 'Gambling and betting'], ['93', 'Sports and recreation'],
    ['94', 'Membership organisations'], ['95', 'Repair of computers and household goods'],
    ['96', 'Other personal services'], ['97', 'Households as employers'],
    ['98', 'Household own-use production'], ['99', 'Extraterritorial bodies'],
  ]);

  const tables = { STATES, STATE_HINTS, OWNERSHIP, NIC2004, NIC2008 };
  if (typeof module === 'object' && module.exports) module.exports = tables;
  else root.CinTables = tables;
})(typeof self !== 'undefined' ? self : this);
