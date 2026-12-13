"use strict";

const get = (id) => document.getElementById(id);
const domainInput = get("domain-name");
const periodInput = get("period");
const domainResult = get("domain-result");
const addButton = get("add-domain");
const companyFields = get("business-fields");
const steps = [
  get("domain-step"),
  get("contact-step"),
  get("confirmation-step"),
];
const stepIndicators = document.querySelectorAll(".steps li");

const annualPrice = 1000;
const vatRate = 0.24;
const unavailableDomains = new Set(
  ["eesti.ee", "internet.ee", "näide.ee", "example.ee"].map((domain) => new URL(`https://${domain}`).hostname),
);
const currency = new Intl.NumberFormat("et-EE", { style: "currency", currency: "EUR" });
const cart = [];
let checkedDomain = null;
let invoiceUrl = null;
let activeStep = 0;

const money = (cents) => currency.format(cents / 100);
const periodPrice = () => (annualPrice * Number(periodInput.value)) / 12;

function getTotals() {
  const subtotal = cart.reduce((sum, item) => sum + item.price, 0);
  const vat = Math.round(subtotal * vatRate);
  return { subtotal, vat, total: subtotal + vat };
}

function showDomainResult(message, tone = "success") {
  domainResult.textContent = message;
  domainResult.className = message ? `mt-3 alert alert-${tone} mb-0 py-2 text-break` : "mt-3";
}

function clearDomainCheck() {
  checkedDomain = null;
  addButton.hidden = true;
  showDomainResult("");
}

function renderCart() {
  const cartList = get("cart");
  cartList.replaceChildren();
  cart.forEach((item, index) => {
    const row = document.createElement("li");
    row.className = "list-group-item px-0 d-flex gap-2 justify-content-between align-items-start";

    const details = document.createElement("div");
    details.className = "text-break";
    const name = document.createElement("strong");
    name.textContent = item.domain;
    const period = document.createElement("div");
    period.className = "small text-body-secondary";
    period.textContent = item.period;
    details.append(name, period);

    const actions = document.createElement("div");
    actions.className = "text-end flex-shrink-0";
    const price = document.createElement("span");
    price.className = "d-block small";
    price.textContent = money(item.price);
    actions.append(price);
    if (activeStep === 0) {
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "btn btn-link btn-sm p-0";
      remove.textContent = "Eemalda";
      remove.setAttribute("aria-label", `Eemalda ${item.domain}`);
      remove.addEventListener("click", () => {
        cart.splice(index, 1);
        clearDomainCheck();
        renderCart();
        showDomainResult(`${item.domain} eemaldati tellimusest.`, "secondary");
        const remainingButtons = cartList.querySelectorAll("button");
        (remainingButtons[Math.min(index, remainingButtons.length - 1)] || domainInput).focus();
      });
      actions.append(remove);
    }

    row.append(details, actions);
    cartList.append(row);
  });

  get("empty-cart").hidden = cart.length > 0;
  get("totals").hidden = cart.length === 0;
  get("continue").disabled = cart.length === 0;
  const { subtotal, vat, total } = getTotals();
  get("subtotal").textContent = money(subtotal);
  get("vat").textContent = money(vat);
  get("total").textContent = money(total);
}

function showStep(index) {
  activeStep = index;
  steps.forEach((step, position) => {
    step.hidden = position !== index;
    const indicator = stepIndicators[position];
    indicator.classList.toggle("completed", position < index);
    if (position === index) {
      indicator.setAttribute("aria-current", "step");
    } else {
      indicator.removeAttribute("aria-current");
    }
  });
  const confirmation = index === 2;
  get("summary-column").hidden = confirmation;
  get("form-column").classList.toggle("col-lg-8", !confirmation);
  get("form-column").classList.toggle("col-lg-9", confirmation);
  get("form-column").classList.toggle("mx-auto", confirmation);
  renderCart();
  steps[index].querySelector("h1").focus();
}

function normalizedDomain(value) {
  const label = value.trim().normalize("NFC").toLowerCase().replace(/\.ee$/, "");
  if (!/^[a-z0-9äöõüšž](?:[a-z0-9äöõüšž-]*[a-z0-9äöõüšž])?$/.test(label) || label.length > 63) {
    return null;
  }
  try {
    const domain = `${label}.ee`;
    const ascii = new URL(`https://${domain}`).hostname;
    return ascii.split(".")[0].length <= 63 ? { domain, ascii } : null;
  } catch {
    return null;
  }
}

function updatePeriodPrice() {
  get("period-price").textContent = money(periodPrice());
}

function updateBusinessFields() {
  const business = get("business").checked;
  companyFields.hidden = !business;
  companyFields.disabled = !business;
}

function createInvoice(name, email, company, code) {
  const doc = document.implementation.createHTMLDocument("Näidisarve");
  doc.documentElement.lang = "et";
  const meta = doc.createElement("meta");
  meta.setAttribute("charset", "utf-8");
  doc.head.prepend(meta);
  const style = doc.createElement("style");
  style.textContent = "body{font:1rem/1.5 system-ui,sans-serif;max-width:46rem;margin:2rem auto;padding:0 1rem}"
    + "table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:.5rem;border-bottom:1px solid #ccc}"
    + "th:last-child,td:last-child{text-align:right}td:first-child{overflow-wrap:anywhere}";
  doc.head.append(style);

  function append(tag, text, parent = doc.body) {
    const element = doc.createElement(tag);
    element.textContent = text;
    parent.append(element);
    return element;
  }

  append("h1", "Näidisarve");
  append("p", new Intl.DateTimeFormat("et-EE").format(new Date()));
  if (company) append("p", `${company} · registrikood ${code}`);
  append("p", `${name} · ${email}`);
  const table = append("table", "");
  const header = append("tr", "", append("thead", "", table));
  ["Domeen", "Periood", "Hind (KM-ta)"].forEach((label) => append("th", label, header));
  const body = append("tbody", "", table);
  cart.forEach((item) => {
    const row = append("tr", "", body);
    [item.domain, item.period, money(item.price)].forEach((value) => append("td", value, row));
  });
  const { subtotal, vat, total } = getTotals();
  append("p", `Vahesumma ${money(subtotal)}`);
  append("p", `Käibemaks (24%) ${money(vat)}`);
  append("strong", `Kokku ${money(total)}`);
  append("p", "Näidisarve alusel ei pea tegema makset.");

  return URL.createObjectURL(new Blob(
    ["<!doctype html>", doc.documentElement.outerHTML],
    { type: "text/html;charset=utf-8" },
  ));
}

get("domain-form").addEventListener("submit", (event) => {
  event.preventDefault();
  clearDomainCheck();
  const result = normalizedDomain(domainInput.value);
  if (!result) {
    showDomainResult("Sisesta kuni 63 märgi pikkune .ee domeeninimi. Sidekriips ei tohi olla nime alguses ega lõpus.", "danger");
    domainInput.focus();
    return;
  }
  const { domain, ascii } = result;
  if (cart.some((item) => item.ascii === ascii)) {
    showDomainResult(`${domain} on juba tellimuses.`, "warning");
    return;
  }
  if (unavailableDomains.has(ascii)) {
    showDomainResult(`${domain} on näidisandmetes hõivatud. Proovi teist nime.`, "warning");
    return;
  }
  checkedDomain = result;
  showDomainResult(`${domain} on näidisandmetes saadaval.`);
  addButton.hidden = false;
});

domainInput.addEventListener("input", clearDomainCheck);
periodInput.addEventListener("change", updatePeriodPrice);

addButton.addEventListener("click", () => {
  if (!checkedDomain) return;
  cart.push({
    ...checkedDomain,
    period: periodInput.selectedOptions[0].textContent,
    price: periodPrice(),
  });
  const addedDomain = checkedDomain.domain;
  domainInput.value = "";
  clearDomainCheck();
  renderCart();
  showDomainResult(`${addedDomain} lisati tellimusse.`);
  domainInput.focus();
});

get("continue").addEventListener("click", () => showStep(1));
get("back").addEventListener("click", () => showStep(0));
get("individual").addEventListener("change", updateBusinessFields);
get("business").addEventListener("change", updateBusinessFields);

get("contact-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = get("name").value.trim();
  const email = get("email").value;
  const company = get("business").checked ? get("company").value.trim() : "";
  const code = get("registry-code").value;
  invoiceUrl = createInvoice(name, email, company, code);
  get("invoice").href = invoiceUrl;
  get("confirmation-message").textContent =
    `Aitäh, ${name}! Tellimuse summa on ${money(getTotals().total)}.`;
  showStep(2);
});

get("start-over").addEventListener("click", () => {
  URL.revokeObjectURL(invoiceUrl);
  invoiceUrl = null;
  get("invoice").removeAttribute("href");
  cart.length = 0;
  get("domain-form").reset();
  get("contact-form").reset();
  clearDomainCheck();
  updatePeriodPrice();
  updateBusinessFields();
  showStep(0);
});

updatePeriodPrice();
updateBusinessFields();
renderCart();
