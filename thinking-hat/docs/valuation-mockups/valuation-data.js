/* Illustrative results of the Valuations tab formulas on the FY2026 books.
   The live tab calculates these. This file only feeds the mockups. */
window.VALUATION = {
  entity: "PurpleHat Demo, LLC",
  period: "Year ended 31 December 2026",
  suggested: 79506,
  spare: 16717,
  equity: 96223,
  rangeLow: 23880,
  rangeHigh: 125350,
  revenue: 694110,
  revenuePrior: 553480,
  growth: 0.254,
  ni: 19070,
  ebit: 19070,
  ebitda: 25070,
  sde: 25070,
  depreciation: 6000,
  wages: 104520,
  drawings: 18000,
  ocf: 11970,
  capex: 6000,
  maintenance: 6000,
  growthCapex: 0,
  fcf: 5970,
  ownerFcf: 5970,
  wc: 13100,
  cash: 71970,
  buffer: 55253,
  netPpe: 36000,
  dcf: { low: 23880, base: 35080, high: 62255 },
  scenarios: {
    discount: ["25%", "20%", "15%"],
    growth: ["0%", "3%", "8%"],
    terminal: ["0%", "2%", "3%"]
  },
  methods: [
    { name: "DCF, free cash flow", low: 23880, base: 35080, high: 62255 },
    { name: "DCF, owner earnings", low: 23880, base: 35080, high: 62255 },
    { name: "Net income, 3x-5x", low: 57210, base: 76280, high: 95350 },
    { name: "EBIT, 3x-5x", low: 57210, base: 76280, high: 95350 },
    { name: "EBITDA, 3x-5x", low: 75210, base: 100280, high: 125350 },
    { name: "SDE, 3x-5x", low: 75210, base: 100280, high: 125350 },
    { name: "Net income, 2.0x-4.0x", low: 38140, base: 62931, high: 76280 },
    { name: "EBIT, 2.0x-4.0x", low: 38140, base: 62931, high: 76280 },
    { name: "EBITDA, 2.0x-4.0x", low: 50140, base: 82731, high: 100280 },
    { name: "SDE, 2.0x-4.0x", low: 50140, base: 82731, high: 100280 }
  ],
  sources: [
    ["FE International, 22 Sep 2026", "Owner-operated ecommerce about 2.0x to 4.0x SDE. A typical founder-run store near 3.0x. Established brands about 3.0x to 6.0x EBITDA.", "https://www.feinternational.com/blog/value-and-sell-an-e-commerce-business"],
    ["BizBuySell, via Website Closers (26 Nov 2026) and Equidam (15 Nov 2026)", "Website and ecommerce sales average about 3.3x SDE. Published figures run from 3.28x to 3.43x.", "https://www.websiteclosers.com/resources/ebitda-and-sde-multiples-by-industry/"],
    ["Eightx, 11 Jun 2026", "Brands under $5m of revenue about 2.5x to 3.5x SDE.", "https://eightx.co/blog/how-ecommerce-brands-are-valued"],
    ["Acquire.com, 28 Sep 2026", "Ecommerce about 2x to 4x profit.", "https://blog.acquire.com/business-valuation-multiples-by-industry/"],
    ["Damodaran, NYU Stern, January 2026", "US 10-year Treasury 4.18% at 1 Jan 2026. Implied US equity risk premium 4.23%. Listed US retail cost of capital about 7.3%, used only as a reference.", "http://pages.stern.nyu.edu/~adamodar/"],
    ["Secret CFO, 10 Jan 2026, forwarded by Drake Gens on 8 Dec 2026", "Maintenance capex keeps current capacity. Growth capex expands it. The books have one equipment line, so depreciation is the maintenance proxy.", ""]
  ]
};
