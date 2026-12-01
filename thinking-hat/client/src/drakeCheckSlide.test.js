import assert from "node:assert/strict";
import test from "node:test";
import { calcBar, suggestChoice } from "./drakeCheckMath.js";
import { figuresForSlide } from "./components/drake-check/slideFigures.js";

const owe = {
  accountsPayable: null,
  shortTermLoans: null,
  creditCards: null,
  otherCurrentLiabilities: null,
};

test("blank Enter My Numbers fields stay blank until a sibling in that group has a number", () => {
  const blank = {
    cash: null,
    accountsReceivable: null,
    inventory: null,
    ...owe,
  };
  assert.equal(figuresForSlide(blank, "coverage"), blank);
  assert.equal(suggestChoice("q2", figuresForSlide(blank, "coverage")), "");

  const cashOnly = { ...blank, cash: 1000 };
  const have = figuresForSlide(cashOnly, "coverage");
  assert.equal(have.cash, 1000);
  assert.equal(have.accountsReceivable, 0);
  assert.equal(have.inventory, 0);
  assert.equal(have.accountsPayable, null);
  assert.equal(cashOnly.accountsReceivable, null);
  assert.equal(suggestChoice("q2", have), "");

  const ready = figuresForSlide({
    ...blank,
    cash: 20000,
    accountsPayable: 5000,
  }, "coverage");
  assert.equal(ready.inventory, 0);
  assert.equal(ready.shortTermLoans, 0);
  assert.equal(ready.creditCards, 0);
  assert.equal(ready.otherCurrentLiabilities, 0);
  assert.equal(suggestChoice("q2", ready), "3 times or more");
  assert.equal(calcBar("q2", ready).missing, false);
  assert.equal(suggestChoice("q3", ready), "");

  const month = figuresForSlide({ monthlyRevenue: 10000, cogs: 4000, opex: null }, "stress");
  assert.equal(month.opex, 0);
  assert.equal(calcBar("q6", month).missing, false);

  const margin = figuresForSlide({
    trailingRevenue: null,
    trailingProfit: 100,
    interest: null,
    tax: null,
    depreciation: null,
  }, "margin");
  assert.equal(margin.trailingRevenue, null);
  assert.equal(margin.interest, 0);
  assert.equal(margin.depreciation, 0);
  assert.equal(calcBar("q8", margin).missing, true);

  const rentOnly = figuresForSlide({
    rent: 2200,
    salariedStaff: null,
    software: null,
    insurance: null,
    office: null,
    cogs: null,
    opex: null,
  }, "fixed");
  assert.equal(rentOnly.office, 0);
  assert.equal(rentOnly.cogs, null);
  assert.equal(suggestChoice("q5", rentOnly), "");

  const customer = { largestCustomerRevenue: 10, totalRevenue: null };
  assert.equal(figuresForSlide(customer, "customer"), customer);
});
