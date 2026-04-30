function buildAdditionalAccountXml(additionalId?: string | null): string {
  if (!additionalId || !additionalId.trim()) {
    return '';
  }
  return `<cbc:AdditionalAccountID schemeAgencyName="CertEX">${escapeXml(additionalId)}</cbc:AdditionalAccountID>`;
}

/**
 * LHDN MyInvois API Helper
 * For e-Invoice integration with LHDN Malaysia
 */

import crypto from 'crypto';

const MALAYSIAN_STATE_CODES: Record<string, string> = {
  'JOHOR': '01',
  'KEDAH': '02',
  'KELANTAN': '03',
  'MELAKA': '04',
  'NEGERI SEMBILAN': '05',
  'PAHANG': '06',
  'PERAK': '07',
  'PERLIS': '08',
  'PULAU PINANG': '09',
  'SELANGOR': '10',
  'TERENGGANU': '11',
  'SABAH': '12',
  'SARAWAK': '13',
  'WILAYAH PERSEKUTUAN KUALA LUMPUR': '14',
  'KUALA LUMPUR': '14',
  'LABUAN': '15',
  'PUTRAJAYA': '16'
};

function resolveStateCode(state?: string | null, explicitCode?: string | null): string {
  if (explicitCode && explicitCode.trim()) {
    return explicitCode.trim();
  }
  if (!state) {
    return '14';
  }
  const normalized = state.trim().toUpperCase();
  return MALAYSIAN_STATE_CODES[normalized] || '14';
}

interface AddressInfo {
  addressLines: string[];
  city?: string | null;
  state?: string | null;
  postcode?: string | null;
  country?: string | null;
  countrySubentityCode?: string | null;
}

interface LHDNSubmissionPayload {
  documents: Array<Record<string, string>>;
}

function deriveAddressLinesFromString(value?: string | null): string[] {
  if (!value) return [];
  return value
    .split(/\r?\n|,/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

interface MyInvoisConfig {
  client_id: string;
  client_secret_1: string;
  client_secret_2: string;
}

interface TINValidationResponse {
  valid: boolean;
  tin: string;
  name?: string;
  status?: string;
  message?: string;
}

/**
 * Get access token from LHDN MyInvois API
 * Based on: https://sdk.myinvois.hasil.gov.my/api/07-login-as-taxpayer-system/
 */
export async function getMyInvoisAccessToken(config: MyInvoisConfig): Promise<string | null> {
  try {
    // Try both sandbox and production endpoints
    const endpoints = [
      'https://preprod-api.myinvois.hasil.gov.my/connect/token', // Sandbox
      'https://api.myinvois.hasil.gov.my/connect/token'          // Production
    ];

    // Try both client secrets
    const secrets = [config.client_secret_1, config.client_secret_2];

    for (const tokenUrl of endpoints) {
      for (const secret of secrets) {
        try {
          const response = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: new URLSearchParams({
              client_id: config.client_id,
              client_secret: secret,
              grant_type: 'client_credentials',
              scope: 'InvoicingAPI'
            })
          });

          if (response.ok) {
            const data = await response.json();
            console.log(`✓ Successfully authenticated with ${tokenUrl.includes('preprod') ? 'SANDBOX' : 'PRODUCTION'}`);
            return data.access_token;
          }

          // Log error but continue trying
          const errorText = await response.text();
          console.log(`✗ Failed with ${tokenUrl.includes('preprod') ? 'SANDBOX' : 'PRODUCTION'}: ${response.status} ${errorText}`);
        } catch (err) {
          console.log(`✗ Network error with ${tokenUrl}:`, err);
        }
      }
    }

    console.error('Failed to authenticate with all endpoints and secrets');
    return null;
  } catch (error) {
    console.error('Error getting MyInvois access token:', error);
    return null;
  }
}

/**
 * Validate TIN (Tax Identification Number) with LHDN
 * Based on: https://sdk.myinvois.hasil.gov.my/einvoicingapi/01-validate-taxpayer-tin/
 *
 * @param tin - Tax Identification Number (e.g., C23976830020)
 * @param idType - ID Type: NRIC, PASSPORT, BRN, ARMY
 * @param idValue - The actual ID value (e.g., BRN: 201901234567)
 * @param config - MyInvois configuration
 */
export async function validateTIN(
  tin: string,
  idType: string,
  idValue: string,
  config: MyInvoisConfig
): Promise<TINValidationResponse> {
  try {
    // Get access token
    const accessToken = await getMyInvoisAccessToken(config);
    if (!accessToken) {
      return {
        valid: false,
        tin,
        message: 'Failed to authenticate with LHDN MyInvois API'
      };
    }

    // LHDN MyInvois TIN validation endpoint
    const apiUrl = process.env.MYINVOIS_ENV === 'production'
      ? 'https://api.myinvois.hasil.gov.my/api/v1.0/taxpayer/validate'
      : 'https://preprod-api.myinvois.hasil.gov.my/api/v1.0/taxpayer/validate';

    const url = `${apiUrl}/${tin}?idType=${idType}&idValue=${idValue}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      if (response.status === 404) {
        return {
          valid: false,
          tin,
          message: `TIN and ID combination not found or invalid (TIN: ${tin}, ${idType}: ${idValue})`
        };
      }
      if (response.status === 400) {
        return {
          valid: false,
          tin,
          message: `Invalid TIN or ID format (TIN: ${tin}, ${idType}: ${idValue})`
        };
      }
      return {
        valid: false,
        tin,
        message: `Validation failed: ${response.statusText} (TIN: ${tin}, ${idType}: ${idValue})`
      };
    }

    // If 200, TIN is valid
    return {
      valid: true,
      tin,
      status: 'Valid',
      message: 'TIN and ID combination is valid'
    };
  } catch (error) {
    console.error('Error validating TIN:', error);
    return {
      valid: false,
      tin,
      message: 'Error validating TIN'
    };
  }
}



/**
 * Format TIN for display (add hyphens)
 * Example: C23976830020 -> C2-3976-8300-20
 */
export function formatTIN(tin: string): string {
  if (!tin) return '';
  const cleaned = tin.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  if (cleaned.length !== 12) return tin;

  return `${cleaned.substring(0, 2)}-${cleaned.substring(2, 6)}-${cleaned.substring(6, 10)}-${cleaned.substring(10, 12)}`;
}

/**
 * Format BRN for display
 * Example: 201101012342 -> 201101012342 (12 digits)
 */
export function formatBRN(brn: string): string {
  if (!brn) return '';
  const cleaned = brn.replace(/[^0-9]/g, '');
  return cleaned;
}

/**
 * Validate TIN format (basic client-side validation)
 */
export function isValidTINFormat(tin: string): boolean {
  if (!tin) return false;
  const cleaned = tin.replace(/[^A-Z0-9]/gi, '').toUpperCase();
  // Accept common MyInvois sandbox formats: 2 letters (e.g., IG) + 11 digits OR 1 letter + 11 digits
  return (/^[A-Z]{2}[0-9]{11}$/).test(cleaned) || (/^[A-Z]{1}[0-9]{11}$/).test(cleaned);
}

/**
 * Validate BRN format (basic client-side validation)
 */
export function isValidBRNFormat(brn: string): boolean {
  if (!brn) return false;
  const cleaned = brn.replace(/[^0-9]/g, '');
  // BRN format: 12 digits
  return /^[0-9]{12}$/.test(cleaned);
}

/**
 * Validate NRIC format (Malaysia) - 12 digits
 */
export function isValidNRIC(nric: string): boolean {
  if (!nric) return false;
  const cleaned = nric.replace(/[^0-9]/g, '');
  return /^[0-9]{12}$/.test(cleaned);
}


/**
 * Build LHDN e-Invoice JSON (Document Type 01 - Invoice)
 * Based on: https://sdk.myinvois.hasil.gov.my/einvoicingapi/02-submit-invoice/
 */
export interface EInvoiceSupplier {
  name: string;
  tin: string;
  authIdType?: string | null; // NRIC, Passport, Army, Police
  authIdValue?: string | null; // Actual ID value
  brn?: string | null;
  ssmNo?: string | null;
  sstRegistrationNo?: string | null;
  ttxNumber?: string | null;
  additionalAccountId?: string | null;
  msic?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  addressLine3?: string | null;
  city?: string | null;
  state?: string | null;
  postcode?: string | null;
  country?: string | null;
  countrySubentityCode?: string | null;
  email?: string | null;
  phone?: string | null;
  phoneAlt?: string | null;
}

export interface EInvoiceData {
  documentType?: '01' | '02' | '03' | '04' | '11' | '12' | '13' | '14'; // LHDN Document Type (01=Invoice, 02=Credit Note, 03=Debit Note, 04=Refund)
  invoiceNo: string;
  invoiceDate: string; // YYYY-MM-DD
  invoiceTime?: string; // HH:mm:ss
  supplier: EInvoiceSupplier;
  customer: {
    tin: string;
    name: string;
    registrationNo?: string;
    address?: string;
    addressLines?: string[];
    city?: string | null;
    state?: string | null;
    postcode?: string | null;
    country?: string | null;
    countrySubentityCode?: string | null;
    phone?: string | null;
    email?: string | null;
    sstNumber?: string | null;
    idType?: 'NRIC' | 'PASSPORT' | 'BRN' | 'ARMY';
    idValue?: string;
  };
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    taxCode?: string;
    taxRate?: number;
    lineTotal: number;
    taxAmount?: number;
  }>;
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
  currency?: string;
  // Billing Reference (REQUIRED for Credit Note/Debit Note - DR328 validation)
  billingReference?: {
    invoiceId: string;      // Original Invoice Number (e.g., "INV12345")
    invoiceUuid?: string;   // Original Invoice UUID from LHDN (e.g., "GXC91RRA74PN36QXFXTAPZ9K10")
  };
}

function escapeXml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return '';
  }
  const str = String(value);
  if (!str) {
    return '';
  }
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatAmount(amount: number, decimals = 2): string {
  return (Number.isFinite(amount) ? amount : 0).toFixed(decimals);
}

function toSafeDate(value: string | Date | undefined | null): Date | null {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDate(value: string | Date | undefined | null): string {
  const parsed = toSafeDate(value);
  if (!parsed) return '';
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function formatTime(value: string | Date | undefined | null): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{2}:\d{2}:\d{2}$/.test(trimmed)) {
      return `${trimmed}Z`;
    }
    if (/^\d{2}:\d{2}$/.test(trimmed)) {
      return `${trimmed}:00Z`;
    }
    if (/^\d{2}:\d{2}:\d{2}Z$/.test(trimmed)) {
      return trimmed;
    }
  }
  const parsed = toSafeDate(value);
  if (!parsed) return '';
  const hours = String(parsed.getUTCHours()).padStart(2, '0');
  const minutes = String(parsed.getUTCMinutes()).padStart(2, '0');
  const seconds = String(parsed.getUTCSeconds()).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}Z`;
}

function buildAddressXml(address: AddressInfo): string {
  const lines = address.addressLines?.filter((line) => !!line) ?? [];
  const city = address.city?.toString().trim() || '';
  const postcode = address.postcode?.toString().trim() || '';
  const stateCode = resolveStateCode(address.state || '', address.countrySubentityCode);

  const addressLineXml = lines.length > 0
    ? lines.map((line) => `<cac:AddressLine><cbc:Line>${escapeXml(line)}</cbc:Line></cac:AddressLine>`).join('')
    : '';

  return `
    <cac:PostalAddress>
      ${city ? `<cbc:CityName>${escapeXml(city)}</cbc:CityName>` : ''}
      ${postcode ? `<cbc:PostalZone>${escapeXml(postcode)}</cbc:PostalZone>` : ''}
      <cbc:CountrySubentityCode>${escapeXml(stateCode)}</cbc:CountrySubentityCode>
      ${addressLineXml}
      <cac:Country>
        <cbc:IdentificationCode listID="ISO3166-1" listAgencyID="6">MYS</cbc:IdentificationCode>
      </cac:Country>
    </cac:PostalAddress>
  `;
}

function buildSupplierAddressXml(supplier: EInvoiceSupplier): string {
  const addressLines = [
    supplier.addressLine1,
    supplier.addressLine2,
    supplier.addressLine3
  ].filter((line): line is string => !!line && line.trim().length > 0);

  return buildAddressXml({
    addressLines,
    city: supplier.city,
    state: supplier.state,
    postcode: supplier.postcode,
    country: supplier.country,
    countrySubentityCode: supplier.countrySubentityCode
  });
}

function buildCustomerAddressXml(address: AddressInfo): string {
  return buildAddressXml(address);
}

function buildTaxTotalXml(totalTax: number, taxableAmount: number, currency: string, taxTypeCode: string = '01'): string {
  return `
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="${escapeXml(currency)}">${formatAmount(totalTax)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="${escapeXml(currency)}">${formatAmount(taxableAmount)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="${escapeXml(currency)}">${formatAmount(totalTax)}</cbc:TaxAmount>
        <cac:TaxCategory>
          <cbc:ID>${escapeXml(taxTypeCode)}</cbc:ID>
          <cac:TaxScheme>
            <cbc:ID schemeAgencyID="6" schemeID="UN/ECE 5153">OTH</cbc:ID>
          </cac:TaxScheme>
        </cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
  `;
}

export function buildEInvoiceJSON(data: EInvoiceData): LHDNSubmissionPayload {
  const now = new Date();
  const invoiceDate = formatDate(data.invoiceDate) || formatDate(now);
  const invoiceTime = data.invoiceTime
    ? formatTime(data.invoiceTime)
    : formatTime(now);
  const currency = data.currency || 'MYR';
  const documentType = data.documentType || '01'; // Default to Invoice (01)
  const supplier = data.supplier;
  const customerAddressLines = data.customer.addressLines && data.customer.addressLines.length > 0
    ? data.customer.addressLines
    : deriveAddressLinesFromString(data.customer.address);
  const fallbackAddress = data.customer.address && data.customer.address.trim().length > 0
    ? [data.customer.address.trim()]
    : [];
  const customerAddressInfo: AddressInfo = {
    addressLines: (customerAddressLines.length > 0 ? customerAddressLines : fallbackAddress).filter((line) => line && line.trim().length > 0),
    city: data.customer.city,
    state: data.customer.state,
    postcode: data.customer.postcode,
    country: data.customer.country,
    countrySubentityCode: data.customer.countrySubentityCode
  };
  if (customerAddressInfo.addressLines.length === 0 && data.customer.name) {
    customerAddressInfo.addressLines = [data.customer.name];
  }
  const customerContactXml = (data.customer.phone || data.customer.email)
    ? `
      <cac:Contact>
        ${data.customer.phone ? `<cbc:Telephone>${escapeXml(data.customer.phone)}</cbc:Telephone>` : ''}
        ${data.customer.email ? `<cbc:ElectronicMail>${escapeXml(data.customer.email)}</cbc:ElectronicMail>` : ''}
      </cac:Contact>
    `
    : '';

  // Get the most common tax type code from line items (for document-level TaxTotal)
  const documentTaxTypeCode = data.lineItems.length > 0
    ? (data.lineItems[0].taxCode || '01')
    : '01';

  const invoiceLinesXml = data.lineItems.map((item, index) => {
    const quantityValue = Number(item.quantity) || 0;
    const taxAmountValue = Number(item.taxAmount) || 0;
    const lineExtensionAmount = item.lineTotal - taxAmountValue;
    const perUnitTax = quantityValue !== 0 ? taxAmountValue / quantityValue : taxAmountValue;
    const taxSubtotalXml = taxAmountValue
      ? `
        <cac:TaxTotal>
          <cbc:TaxAmount currencyID="${escapeXml(currency)}">${formatAmount(taxAmountValue)}</cbc:TaxAmount>
          <cac:TaxSubtotal>
            <cbc:TaxableAmount currencyID="${escapeXml(currency)}">${formatAmount(lineExtensionAmount)}</cbc:TaxableAmount>
            <cbc:TaxAmount currencyID="${escapeXml(currency)}">${formatAmount(taxAmountValue)}</cbc:TaxAmount>
            <cbc:BaseUnitMeasure unitCode="XLT">${formatAmount(quantityValue, 3)}</cbc:BaseUnitMeasure>
            <cbc:PerUnitAmount currencyID="${escapeXml(currency)}">${formatAmount(perUnitTax)}</cbc:PerUnitAmount>
            <cac:TaxCategory>
              <cbc:ID>${escapeXml(item.taxCode || '01')}</cbc:ID>
              <cac:TaxScheme>
                <cbc:ID schemeAgencyID="6" schemeID="UN/ECE 5153">OTH</cbc:ID>
              </cac:TaxScheme>
            </cac:TaxCategory>
          </cac:TaxSubtotal>
        </cac:TaxTotal>
      `
      : '';

    // UBL order (stable with validator):
    // ID -> InvoicedQuantity -> LineExtensionAmount -> TaxTotal -> Item -> Price -> ItemPriceExtension
    return `
      <cac:InvoiceLine>
        <cbc:ID>${index + 1}</cbc:ID>
        <cbc:InvoicedQuantity unitCode="XLT">${formatAmount(quantityValue, 3)}</cbc:InvoicedQuantity>
        <cbc:LineExtensionAmount currencyID="${escapeXml(currency)}">${formatAmount(lineExtensionAmount)}</cbc:LineExtensionAmount>
        ${taxSubtotalXml}
        <cac:Item>
          <cbc:Description>${escapeXml(item.description)}</cbc:Description>
          <cac:CommodityClassification>
            <cbc:ItemClassificationCode listID="CLASS">003</cbc:ItemClassificationCode>
          </cac:CommodityClassification>
        </cac:Item>
        <cac:Price>
          <cbc:PriceAmount currencyID="${escapeXml(currency)}">${formatAmount(item.unitPrice)}</cbc:PriceAmount>
        </cac:Price>
        <cac:ItemPriceExtension>
          <cbc:Amount currencyID="${escapeXml(currency)}">${formatAmount(lineExtensionAmount)}</cbc:Amount>
        </cac:ItemPriceExtension>
      </cac:InvoiceLine>
    `;
  }).join('');

  // LHDN requires specific PartyIdentification structure
  // Supplier TIN = Authenticated TIN (same as OAuth token)
  // Plus Auth ID (NRIC/Passport/etc)

  const supplierPartyIds: string[] = [];
  supplierPartyIds.push(`
    <cac:PartyIdentification>
      <cbc:ID schemeID="TIN">${escapeXml(supplier.tin)}</cbc:ID>
    </cac:PartyIdentification>
  `);
  if (supplier.authIdValue) {
    const authScheme = (supplier.authIdType || 'NRIC').toUpperCase();
    const value = supplier.authIdValue;
    const include = (authScheme === 'NRIC' && isValidNRIC(value))
      || (authScheme === 'PASSPORT' && value.trim().length > 0)
      || (authScheme === 'ARMY' && value.trim().length > 0);
    if (include) {
      supplierPartyIds.push(`
        <cac:PartyIdentification>
          <cbc:ID schemeID="${escapeXml(authScheme)}">${escapeXml(value)}</cbc:ID>
        </cac:PartyIdentification>
      `);
    }
  }
  const brnValue = supplier.brn && isValidBRNFormat(supplier.brn) ? supplier.brn : (supplier.ssmNo && isValidBRNFormat(supplier.ssmNo) ? supplier.ssmNo : null);
  if (brnValue) {
    supplierPartyIds.push(`
      <cac:PartyIdentification>
        <cbc:ID schemeID="BRN">${escapeXml(brnValue)}</cbc:ID>
      </cac:PartyIdentification>
    `);
  }
  if (supplier.sstRegistrationNo) {
    supplierPartyIds.push(`
      <cac:PartyIdentification>
        <cbc:ID schemeID="SST">${escapeXml(supplier.sstRegistrationNo)}</cbc:ID>
      </cac:PartyIdentification>
    `);
  }
  if (supplier.ttxNumber) {
    supplierPartyIds.push(`
      <cac:PartyIdentification>
        <cbc:ID schemeID="TTX">${escapeXml(supplier.ttxNumber)}</cbc:ID>
      </cac:PartyIdentification>
    `);
  }

  const supplierIdentificationXml = `
    <cbc:IndustryClassificationCode name="Software development">${escapeXml(supplier.msic || '62010')}</cbc:IndustryClassificationCode>
    ${supplierPartyIds.join('\n')}
  `;

  const supplierLegalEntityXml = `
    <cac:PartyLegalEntity>
      <cbc:RegistrationName>${escapeXml(supplier.name)}</cbc:RegistrationName>
    </cac:PartyLegalEntity>
  `;

  const supplierContactXml = (supplier.email || supplier.phone || supplier.phoneAlt)
    ? `
      <cac:Contact>
        ${supplier.phone ? `<cbc:Telephone>${escapeXml(supplier.phone)}</cbc:Telephone>` : ''}
        ${supplier.phoneAlt ? `<cbc:Telefax>${escapeXml(supplier.phoneAlt)}</cbc:Telefax>` : ''}
        ${supplier.email ? `<cbc:ElectronicMail>${escapeXml(supplier.email)}</cbc:ElectronicMail>` : ''}
      </cac:Contact>
    ` : '';

  // LHDN requires specific PartyIdentification structure for customer
  // ORDER MATTERS: TIN must be FIRST, then NRIC/BRN/PASSPORT, then SST
  const customerPartyIds: string[] = [];

  // 1. TIN - MUST BE FIRST
  if (isValidTINFormat(data.customer.tin)) {
    customerPartyIds.push(`
      <cac:PartyIdentification>
        <cbc:ID schemeID="TIN">${escapeXml(data.customer.tin)}</cbc:ID>
      </cac:PartyIdentification>
    `);
  }

  // 2. Primary ID (NRIC/BRN/PASSPORT/ARMY)
  const custScheme = (data.customer.idType || 'NRIC').toUpperCase();
  const custId = data.customer.idValue || '';
  if (custId) {
    const include = (custScheme === 'NRIC' && isValidNRIC(custId))
      || (custScheme === 'BRN' && isValidBRNFormat(custId))
      || (custScheme === 'PASSPORT' && custId.trim().length > 0)
      || (custScheme === 'ARMY' && custId.trim().length > 0);
    if (include) {
      customerPartyIds.push(`
        <cac:PartyIdentification>
          <cbc:ID schemeID="${escapeXml(custScheme)}">${escapeXml(custId)}</cbc:ID>
        </cac:PartyIdentification>
      `);
    }
  }

  // 3. SST (if available)
  if (data.customer.sstNumber) {
    customerPartyIds.push(`
      <cac:PartyIdentification>
        <cbc:ID schemeID="SST">${escapeXml(data.customer.sstNumber)}</cbc:ID>
      </cac:PartyIdentification>
    `);
  }
  const customerIdentificationXml = `
    ${customerPartyIds.join('\n')}
  `;

  // Build BillingReference XML (REQUIRED for Credit Note/Debit Note - DR328 validation)
  let billingReferenceXml = '';
  if (data.billingReference && (documentType === '02' || documentType === '03')) {
    // For Credit Note (02) and Debit Note (03), MUST include BillingReference
    billingReferenceXml = `
  <cac:BillingReference>
    <cac:InvoiceDocumentReference>
      <cbc:ID>${escapeXml(data.billingReference.invoiceId)}</cbc:ID>${data.billingReference.invoiceUuid ? `
      <cbc:UUID>${escapeXml(data.billingReference.invoiceUuid)}</cbc:UUID>` : ''}
    </cac:InvoiceDocumentReference>
  </cac:BillingReference>`;
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:ID>${escapeXml(data.invoiceNo)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(invoiceDate)}</cbc:IssueDate>
  <cbc:IssueTime>${escapeXml(invoiceTime)}</cbc:IssueTime>
  <cbc:InvoiceTypeCode listID="UNCL1001" listAgencyID="6" listVersionID="1.0">${escapeXml(documentType)}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${escapeXml(currency)}</cbc:DocumentCurrencyCode>
  <cbc:TaxCurrencyCode>${escapeXml(currency)}</cbc:TaxCurrencyCode>${billingReferenceXml}
  <cac:AccountingSupplierParty>
    ${buildAdditionalAccountXml(supplier.additionalAccountId)}
    <cac:Party>
      ${supplierIdentificationXml}
      ${buildSupplierAddressXml(supplier)}
      ${supplierLegalEntityXml}
      ${supplierContactXml}
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      ${customerIdentificationXml}
      ${buildCustomerAddressXml(customerAddressInfo)}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(data.customer.name)}</cbc:RegistrationName>
      </cac:PartyLegalEntity>
      ${customerContactXml}
    </cac:Party>
  </cac:AccountingCustomerParty>
  ${buildTaxTotalXml(data.taxAmount, data.subtotal, currency, documentTaxTypeCode)}
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${escapeXml(currency)}">${formatAmount(data.subtotal)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${escapeXml(currency)}">${formatAmount(data.subtotal)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${escapeXml(currency)}">${formatAmount(data.totalAmount)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${escapeXml(currency)}">${formatAmount(data.totalAmount)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  ${invoiceLinesXml}
</Invoice>`;

  const documentBuffer = Buffer.from(xml, 'utf-8');
  const documentHash = crypto.createHash('sha256').update(documentBuffer).digest('hex');

  // Build document object - LHDN requires these exact fields!
  const base64 = documentBuffer.toString('base64');

  const doc: Record<string, any> = {
    format: 'XML',
    documentHash: documentHash,
    codeNumber: data.invoiceNo || 'invoice',
    document: base64
  };



  return { documents: [doc] };
}

/**
 * Submit e-Invoice to LHDN MyInvois
 */
export interface SubmitEInvoiceResponse {
  success: boolean;
  submissionUid?: string;
  documentId?: string;
  invoiceCodeNumber?: string;
  qrCode?: string;
  validationLink?: string;
  error?: string;
  errorCode?: string;
  errorDetails?: unknown;
}

export async function submitEInvoice(
  einvoiceJSON: unknown,
  config: MyInvoisConfig
): Promise<SubmitEInvoiceResponse> {
  try {
    const accessToken = await getMyInvoisAccessToken(config);
    if (!accessToken) {
      return {
        success: false,
        error: 'Failed to authenticate with LHDN MyInvois API'
      };
    }

    const apiUrl = process.env.MYINVOIS_ENV === 'production'
      ? 'https://api.myinvois.hasil.gov.my/api/v1.0/documentsubmissions'
      : 'https://preprod-api.myinvois.hasil.gov.my/api/v1.0/documentsubmissions';





    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(einvoiceJSON)
    });

    if (!response.ok) {
      const errorText = await response.text();
      let errorData: unknown;
      try {
        errorData = JSON.parse(errorText);
      } catch {
        errorData = { message: response.statusText, raw: errorText };
      }
      console.error('LHDN submission error:', errorData as any);
      return {
        success: false,
        error: (errorData as any)?.message || JSON.stringify(errorData) || `HTTP ${response.status}: ${response.statusText}`,
        errorCode: String(response.status),
        errorDetails: errorData
      };
    }

    const data: any = await response.json();

    // Check if there are accepted documents
    if (data.acceptedDocuments && data.acceptedDocuments.length > 0) {
      const acceptedDoc = data.acceptedDocuments[0];
      return {
        success: true,
        submissionUid: data.submissionUid,
        documentId: acceptedDoc.uuid, // Use UUID from acceptedDocuments
        invoiceCodeNumber: acceptedDoc.invoiceCodeNumber,
        qrCode: data.qrCode,
        validationLink: data.validationLink
      };
    }

    // Check if there are rejected documents
    if (data.rejectedDocuments && data.rejectedDocuments.length > 0) {
      const rejectedDoc = data.rejectedDocuments[0];
      return {
        success: false,
        error: rejectedDoc.error?.message || 'Document rejected by LHDN',
        errorCode: rejectedDoc.error?.code || 'REJECTED',
        errorDetails: rejectedDoc.error
      };
    }

    // Fallback for old response format
    return {
      success: true,
      submissionUid: data.submissionUid,
      documentId: data.documentId,
      qrCode: data.qrCode,
      validationLink: data.validationLink
    };
  } catch (error: any) {
    console.error('Error submitting e-Invoice:', error);
    return {
      success: false,
      error: error.message || 'Error submitting e-Invoice to LHDN'
    };
  }
}

/**
 * Get e-Invoice status from LHDN
 */
export interface EInvoiceStatusResponse {
  success: boolean;
  status?: 'draft' | 'submitted' | 'validated' | 'cancelled' | 'rejected' | 'failed';
  qrCode?: string;
  validationLink?: string;
  error?: string;
}

export async function getEInvoiceStatus(
  submissionUid: string,
  config: MyInvoisConfig
): Promise<EInvoiceStatusResponse> {
  try {
    const accessToken = await getMyInvoisAccessToken(config);
    if (!accessToken) {
      return {
        success: false,
        error: 'Failed to authenticate with LHDN MyInvois API'
      };
    }

    const apiUrl = process.env.MYINVOIS_ENV === 'production'
      ? `https://api.myinvois.hasil.gov.my/api/v1.0/documentsubmission/${submissionUid}`
      : `https://preprod-api.myinvois.hasil.gov.my/api/v1.0/documentsubmission/${submissionUid}`;

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText}`
      };
    }

    const data = await response.json();
    return {
      success: true,
      status: data.status,
      qrCode: data.qrCode,
      validationLink: data.validationLink
    };
  } catch (error: any) {
    console.error('Error getting e-Invoice status:', error);
    return {
      success: false,
      error: error.message || 'Error getting e-Invoice status from LHDN'
    };
  }
}

/**
 * Get document details from LHDN by document UUID
 * Used for validating supplier invoices
 * @param documentUuid - Document UUID from supplier's e-Invoice
 * @param config - LHDN MyInvois configuration
 */
export async function getDocumentDetails(
  documentUuid: string,
  config: MyInvoisConfig
): Promise<{
  success: boolean;
  error?: string;
  document?: {
    uuid: string;
    submissionUid?: string;
    longId?: string;
    documentType?: string;
    documentNumber?: string;
    issueDate?: string;
    supplierTin?: string;
    supplierName?: string;
    buyerTin?: string;
    buyerName?: string;
    totalAmount?: number;
    status?: string;
    qrCode?: string;
    validationLink?: string;
  };
}> {
  try {
    const accessToken = await getMyInvoisAccessToken(config);
    if (!accessToken) {
      return {
        success: false,
        error: 'Failed to authenticate with LHDN MyInvois API'
      };
    }

    // GET /api/v1.0/documents/{uuid}/details
    const apiUrl = process.env.MYINVOIS_ENV === 'production'
      ? `https://api.myinvois.hasil.gov.my/api/v1.0/documents/${documentUuid}/details`
      : `https://preprod-api.myinvois.hasil.gov.my/api/v1.0/documents/${documentUuid}/details`;

    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        success: false,
        error: `HTTP ${response.status}: ${response.statusText} - ${errorText}`
      };
    }

    const data = await response.json();

    // Debug: Log LHDN API response to check actual field names
    console.log('🔍 LHDN API Response:', JSON.stringify(data, null, 2));

    // Determine validation link based on environment
    // Format: {envbaseurl}/{uuid}/share/{longId}
    // Reference: https://sdk.myinvois.hasil.gov.my/einvoicingapi/08-get-document-details/
    const isProduction = process.env.MYINVOIS_ENV === 'production';
    const baseUrl = isProduction
      ? 'https://myinvois.hasil.gov.my'
      : 'https://preprod.myinvois.hasil.gov.my';

    // Construct validation link using longId from API response
    const uuid = data.uuid || documentUuid;
    const longId = data.longId;

    let validationLink = '';
    if (longId) {
      // Official format: {baseurl}/{uuid}/share/{longId}
      validationLink = `${baseUrl}/${uuid}/share/${longId}`;
    } else {
      // Fallback if longId not available (shouldn't happen for valid documents)
      validationLink = `${baseUrl}/${uuid}`;
      console.warn('⚠️ longId not found in LHDN API response, using fallback URL');
    }

    // Parse response and extract relevant fields
    // Field mapping based on: https://sdk.myinvois.hasil.gov.my/einvoicingapi/08-get-document-details/
    return {
      success: true,
      document: {
        uuid: uuid,
        submissionUid: data.submissionUid,
        longId: longId,
        documentType: data.typeName || data.documentType,
        // internalId = Supplier's invoice number (e.g., "INV-2024-001")
        documentNumber: data.internalId || data.documentNumber || data.invoiceNumber,
        issueDate: data.dateTimeIssued || data.issueDate,
        supplierTin: data.issuerTin || data.supplierTin || data.sellerTin,
        supplierName: data.issuerName || data.supplierName || data.sellerName,
        buyerTin: data.receiverId || data.buyerTin,
        buyerName: data.receiverName || data.buyerName,
        totalAmount: data.totalPayableAmount || data.totalAmount || data.grandTotal,
        status: data.status,
        qrCode: data.qrCode,
        validationLink: validationLink
      }
    };
  } catch (error: any) {
    console.error('Error getting document details:', error);
    return {
      success: false,
      error: error.message || 'Error getting document details from LHDN'
    };
  }
}

/**
 * Cancel e-Invoice (within 72 hours)
 * @param documentUuid - Document UUID (NOT submission UID) - from einvoice_uuid field
 * @param reason - Cancellation reason (max 300 chars)
 * @param config - LHDN MyInvois configuration
 */
export async function cancelEInvoice(
  documentUuid: string,
  reason: string,
  config: MyInvoisConfig
): Promise<{ success: boolean; error?: string }> {
  try {
    const accessToken = await getMyInvoisAccessToken(config);
    if (!accessToken) {
      return {
        success: false,
        error: 'Failed to authenticate with LHDN MyInvois API'
      };
    }

    // CORRECT API endpoint according to LHDN MyInvois SDK
    // PUT /api/v1.0/documents/state/{uuid}/state
    const apiUrl = process.env.MYINVOIS_ENV === 'production'
      ? `https://api.myinvois.hasil.gov.my/api/v1.0/documents/state/${documentUuid}/state`
      : `https://preprod-api.myinvois.hasil.gov.my/api/v1.0/documents/state/${documentUuid}/state`;

    const response = await fetch(apiUrl, {
      method: 'PUT', // CORRECT: PUT (not POST)
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        status: 'cancelled',
        reason: reason
      })
    });

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;

      try {
        const errorData = await response.json();
        console.error('LHDN Cancel Error Response:', JSON.stringify(errorData, null, 2));

        // Extract error message from various possible formats
        if (errorData.error) {
          errorMessage = typeof errorData.error === 'string' ? errorData.error : JSON.stringify(errorData.error);
        } else if (errorData.message) {
          errorMessage = errorData.message;
        } else if (errorData.errors && Array.isArray(errorData.errors)) {
          errorMessage = errorData.errors.map((e: any) => e.message || e).join(', ');
        } else {
          errorMessage = JSON.stringify(errorData);
        }
      } catch (parseError) {
        console.error('Failed to parse LHDN error response:', parseError);
      }

      return {
        success: false,
        error: errorMessage
      };
    }

    return { success: true };
  } catch (error: any) {
    console.error('Error cancelling e-Invoice:', error);
    return {
      success: false,
      error: error.message || 'Error cancelling e-Invoice'
    };
  }
}

