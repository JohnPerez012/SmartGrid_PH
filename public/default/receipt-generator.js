// ============================================
// RECEIPT GENERATOR - SmartGrid PH
// Downloadable billing receipt with dynamic charges from Firestore
// ============================================

import { doc, getDoc, collection, query, where, orderBy, limit, getDocs, setDoc } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

// Charge field labels for display
const chargeLabels = {
    // Generation and Transmission
    generationCharge: 'Generation Charge',
    transmissionSystemCharge: 'Transmission System Charge',
    transmissionDemandCharge: 'Transmission Demand Charge',
    systemLossCharge: 'System Loss Charge',
    // Distribution, Supply and Metering
    distributionSystemCharge: 'Distribution System Charge',
    supplySystemCharge: 'Supply System Charge',
    supplyRetailCharge: 'Supply Retail Charge',
    meteringSystemCharge: 'Metering System Charge',
    meteringRetailCharge: 'Metering Retail Charge',
    // Others
    lifelineDiscount: 'Lifeline Discount',
    lifelineSubsidyCharge: 'Lifeline Subsidy Charge',
    seniorCitizenDiscount: 'Senior Citizen Discount',
    seniorCitizenSubsidyCharge: 'Senior Citizen Subsidy Charge',
    reinvestmentFund: 'Rate Fixing – Sustainable Capital Expenditure',
    propertyRentals: 'Property Rentals',
    otherCharges: 'Other Charges',
    // Government Universal Charges
    missionaryElectrificationCharge: 'Missionary Electrification Charge',
    watershedCharge: 'Watershed / Environmental Charge',
    npcStrandedContractCosts: 'NPC Stranded Contract Cost Charge',
    fitAllowance: 'Feed-In Tariff Allowance (Renewable Energy)',
    geaAllRenewableEnergy: 'GEA-All (Renewable Energy)',
    // Government Taxes
    franchiseTax: 'Franchise Tax',
    localGovtTax: 'Local Government Tax',
    vatGeneration: 'Value-Added Tax on Generation',
    vatTransmission: 'Value-Added Tax on Transmission',
    vatSystemLoss: 'Value-Added Tax on System Loss',
    vatDistribution: 'Value-Added Tax on Distribution and Other Charges'
};

// Fixed monthly charges (per month instead of per kWh)
const fixedMonthlyCharges = ['meteringRetailCharge', 'reinvestmentFund'];

// Charge categories for grouping
const chargeCategories = {
    'Generation and Transmission': ['generationCharge', 'transmissionSystemCharge', 'transmissionDemandCharge', 'systemLossCharge'],
    'Distribution, Supply and Metering': ['distributionSystemCharge', 'supplySystemCharge', 'supplyRetailCharge', 'meteringSystemCharge', 'meteringRetailCharge'],
    'Others': ['lifelineDiscount', 'lifelineSubsidyCharge', 'seniorCitizenDiscount', 'seniorCitizenSubsidyCharge', 'reinvestmentFund', 'propertyRentals', 'otherCharges'],
    'Govt Rev. Universal Chrgs': ['missionaryElectrificationCharge', 'watershedCharge', 'npcStrandedContractCosts', 'fitAllowance', 'geaAllRenewableEnergy'],
    'Govt Rev. on Taxes': ['franchiseTax', 'localGovtTax', 'vatGeneration', 'vatTransmission', 'vatSystemLoss', 'vatDistribution']
};

/**
 * Load charges from Firestore
 */
async function loadChargesFromFirestore(db) {
    try {
        const chargesDoc = await getDoc(doc(db, 'settings', 'charges'));
        if (chargesDoc.exists()) {
            return chargesDoc.data();
        }
        return {};
    } catch (err) {
        console.error('Failed to load charges:', err);
        return {};
    }
}

/**
 * Format date for receipt
 */
function formatDate(date) {
    if (!date) return '-';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
}

/**
 * Format month-year for billing period
 */
function formatMonthYear(date) {
    if (!date) return '-';
    const d = date instanceof Date ? date : new Date(date);
    return d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
}

/**
 * Calculate due date (typically 30 days from billing date)
 */
function calculateDueDate(billingDate, daysUntilDue = 30) {
    const date = billingDate instanceof Date ? billingDate : new Date(billingDate);
    const dueDate = new Date(date);
    dueDate.setDate(dueDate.getDate() + daysUntilDue);
    return dueDate;
}

/**
 * Generate unique ARN (Acquirer Reference Number)
 * Format: YYMMDDHHMMSSXXXXX with leading zeros removed from date/time
 * Example: 26121415305512345 (26=year, 12=month, 14=day, 15=hour, 30=min, 55=sec, 12345=random)
 */
function generateARN(accountNumber = '', recordedAt = new Date()) {
    const date = recordedAt instanceof Date ? recordedAt : new Date(recordedAt);
    const year = String(date.getFullYear()).slice(-2); // Last 2 digits of year
    const month = String(date.getMonth() + 1); // Remove leading zero
    const day = String(date.getDate()); // Remove leading zero
    const hours = String(date.getHours()); // Remove leading zero
    const minutes = String(date.getMinutes()); // Remove leading zero
    const seconds = String(date.getSeconds()); // Remove leading zero
    
    // Generate random 5-digit suffix, but remove leading zeros if present
    let randomSuffix = String(Math.floor(Math.random() * 100000));
    // Only keep if it's not just zeros, otherwise regenerate
    if (randomSuffix === '00000') {
        randomSuffix = String(Math.floor(Math.random() * 100000));
    }
    // Remove leading zeros from suffix
    randomSuffix = String(parseInt(randomSuffix));
    
    return `${year}${month}${day}${hours}${minutes}${seconds}${randomSuffix}`;
}

/**
 * Generate receipt HTML content
 */
function generateReceiptHTML(data) {
    const {
        cooperativeName = 'CEBU ELECTRICAL COOPERATIVE INC.',
        accountNumber = '',
        customerName = '',
        customerAddress = '',
        meterNumber = '',
        billingPeriod = '',
        presentReading = 0,
        previousReading = 0,
        kwhUsed = 0,
        periodFrom = '',
        periodTo = '',
        dueDate = '',
        numberOfDays = 30,
        charges = {},
        totalAmount = 0,
        perKwhRate = 0,
        recordedAt = new Date(),
        consumptionHistory = [],
        arn = ''
    } = data;

    // Calculate amounts for each charge
    let chargeRows = '';

    // Calculate VAT-related amounts
    const taxCharges = ['franchiseTax', 'localGovtTax', 'vatGeneration', 'vatTransmission', 'vatSystemLoss', 'vatDistribution'];
    let vatAmountSales = 0;
    
    for (const field of taxCharges) {
        const rate = charges[field] || 0;
        if (rate > 0) {
            const amount = Math.round((rate * kwhUsed) * 100) / 100; // Round to 2 decimal places
            vatAmountSales += amount;
        }
    }
    
    const vatableSales = totalAmount - vatAmountSales;
    const vatExemptSales = 0.00;
    const vatZeroRatedSales = 0.00;

    for (const [category, fields] of Object.entries(chargeCategories)) {
        let categoryHtml = `<tr class="category-header"><td colspan="3"><strong>${category}</strong></td></tr>`;
        let hasCharges = false;

        for (const field of fields) {
            const rate = charges[field] || 0;
            if (rate === 0 && field !== 'lifelineDiscount' && field !== 'seniorCitizenSubsidyCharge') continue;
            
            hasCharges = true;
            const isFixed = fixedMonthlyCharges.includes(field);
            const unit = isFixed ? '/Month' : '/kWh';
            const amount = isFixed ? rate : Math.round((rate * kwhUsed) * 100) / 100; // Round to 2 decimal places
            
            categoryHtml += `
                <tr>
                    <td>${chargeLabels[field] || field}</td>
                    <td class="rate-col">${rate.toFixed(4)} ${unit}</td>
                    <td class="amount-col">${amount.toFixed(2)}</td>
                </tr>
            `;
        }

        if (hasCharges) {
            chargeRows += categoryHtml;
        }
    }

    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Billing Receipt - ${customerName}</title>
    <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
            font-family: 'Courier New', monospace; 
            font-size: 11px; 
            line-height: 1.3;
            background: #fff;
            color: #000;
        }
        .receipt-container {
            width: 380px;
            margin: 20px auto;
            padding: 15px;
            border: 2px solid #000;
        }
        .header {
            text-align: center;
            border: 1px solid #000;
            padding: 8px;
            margin-bottom: 10px;
            font-weight: bold;
            font-size: 13px;
        }
        .section {
            border: 1px solid #000;
            margin-bottom: 10px;
        }
        .section-title {
            background: #fff;
            padding: 5px 10px;
            font-weight: bold;
            text-align: center;
            border-bottom: 1px solid #000;
        }
        .section-content {
            padding: 8px 10px;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 3px;
        }
        .info-label { color: #666; }
        .info-value { font-weight: bold; }
        .account-number {
            font-size: 18px;
            font-weight: bold;
            text-align: center;
            margin: 8px 0;
        }
        .meter-number {
            font-size: 16px;
            font-weight: bold;
        }
        .billing-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 5px;
        }
        .amount-box {
            text-align: center;
            margin: 10px 0;
        }
        .amount-label { font-size: 10px; color: #666; }
        .amount-value { font-size: 24px; font-weight: bold; }
        .per-kwh { font-size: 10px; color: #666; }
        .per-kwh-value { font-size: 18px; font-weight: bold; }
        
        /* Charges table */
        .charges-table {
            width: 100%;
            border-collapse: collapse;
            font-size: 10px;
        }
        .charges-table th,
        .charges-table td {
            padding: 2px 4px;
            text-align: left;
        }
        .charges-table th {
            border-bottom: 1px solid #000;
        }
        .charges-table .category-header td {
            padding-top: 8px;
            padding-bottom: 4px;
            font-size: 11px;
            font-weight: bold;
            background: rgba(0, 0, 0, 0.05);
            border-top: 1px solid #000;
        }
        .charges-table .rate-col {
            text-align: right;
            font-size: 9px;
        }
        .charges-table .amount-col {
            text-align: right;
            width: 60px;
        }
        .total-row {
            border-top: 2px solid #000;
            font-weight: bold;
        }
        .total-row td {
            padding-top: 5px;
        }
        
        @media print {
            body { margin: 0; }
            .receipt-container { 
                border: none; 
                margin: 0;
                width: 100%;
            }
            .no-print { display: none; }
        }
    </style>
</head>
<body>
    <div class="receipt-container">
        <!-- Header -->
        <div class="header">${cooperativeName}</div>
        
        <!-- Account Information -->
        <div class="section">
            <div class="section-title">Account Information</div>
            <div class="section-content">
                <div class="account-number">${accountNumber || '0000000000'}</div>
                <div class="info-row">
                    <span class="info-label">Acc. No.</span>
                    <span class="info-value"></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Name</span>
                    <span class="info-value">${customerName}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Address</span>
                    <span class="info-value">${customerAddress}</span>
                </div>
                <div class="info-row">
                    <span class="info-label">Bus. Style</span>
                    <span class="info-value"></span>
                </div>
                <div class="info-row">
                    <span class="info-label">TIN No</span>
                    <span class="info-value"></span>
                </div>
                <div class="info-row">
                    <span class="info-label">Type</span>
                    <span class="info-value"></span>
                </div>
            </div>
        </div>
        
        <!-- Billing Information -->
        <div class="section">
            <div class="section-title">Billing Information</div>
            <div class="section-content">
                <div class="info-row">
                    <span class="info-label">Meter No :</span>
                    <span class="meter-number">${meterNumber || '000000'}</span>
                </div>
                <div class="billing-grid">
                    <div class="info-row">
                        <span class="info-label">Billing Period</span>
                        <span class="info-value">: ${billingPeriod}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Due Date:</span>
                        <span class="info-value">${dueDate}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Pres. Reading</span>
                        <span class="info-value">: ${presentReading}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Period To</span>
                        <span class="info-value">: ${periodTo}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Prev. Reading</span>
                        <span class="info-value">: ${previousReading}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Period From:</span>
                        <span class="info-value">${periodFrom}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">kWh Used:</span>
                        <span class="info-value">${kwhUsed}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">KWH</span>
                        <span class="info-value">No</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">Of</span>
                        <span class="info-value">Days</span>
                    </div>
                    <div class="info-row">
                        <span class="info-value">${numberOfDays}</span>
                    </div>
                </div>
                
                <div style="display: flex; justify-content: space-between; margin-top: 10px;">
                    <div class="amount-box">
                        <div class="amount-label">Ammount Due:</div>
                        <div class="amount-value">${totalAmount.toFixed(2)}</div>
                    </div>
                    <div class="amount-box">
                        <div class="per-kwh">>> Per kWh <<</div>
                        <div class="per-kwh-value">${perKwhRate.toFixed(2)}</div>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- Charges Breakdown -->
        <div class="section">
            <table class="charges-table">
                <thead>
                    <tr>
                        <th></th>
                        <th class="rate-col"></th>
                        <th class="amount-col">Amt (Php)</th>
                    </tr>
                </thead>
                <tbody>
                    ${chargeRows}
                    <tr class="total-row">
                        <td colspan="2">Total Amount:</td>
                        <td class="amount-col">${totalAmount.toFixed(2)}</td>
                    </tr>
                </tbody>
            </table>
            
            <!-- VAT Summary Section -->
            <div style="margin-top: 10px; border-top: 1px solid #000; padding-top: 8px;">
                <div style="display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 10px;">
                    <span>Vatable Sales</span>
                    <span>${vatableSales.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 10px;">
                    <span>VAT-Exempt Sales</span>
                    <span>${vatExemptSales.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; margin-bottom: 3px; font-size: 10px;">
                    <span>VAT Zero-Rated Sales</span>
                    <span>${vatZeroRatedSales.toFixed(2)}</span>
                </div>
                <div style="display: flex; justify-content: space-between; font-size: 10px; font-weight: bold; border-top: 1px solid #000; padding-top: 3px;">
                    <span>VAT Amount Sales</span>
                    <span>${vatAmountSales.toFixed(2)}</span>
                </div>
            </div>
        </div>
        
        <!-- Disconnection Notice -->
        <div class="section">
            <div class="section-title">Important Notice</div>
            <div class="section-content" style="font-size: 9px; line-height: 1.4; text-align: center;">
                <p style="margin: 5px 0;">Systematically readed: ${new Date(recordedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                <p style="margin: 5px 0; font-weight: bold;">This will serve as your disconnection notice if not paid two (2) days after the due date</p>
            </div>
        </div>
        
        <!-- Consumption History Reference -->
        <div class="section">
            <div class="section-title">For Reference - 3 Months Consumption</div>
            <div class="section-content">
                <table class="charges-table" style="font-size: 9px;">
                    <thead>
                        <tr>
                            <th>Month</th>
                            <th style="text-align: right;">Consumption</th>
                            <th style="text-align: right;">Per kWh</th>
                            <th style="text-align: right;">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${consumptionHistory.slice(0, 3).map(entry => {
                            const monthDate = entry.date instanceof Date ? entry.date : new Date(entry.date);
                            const month = monthDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
                            const consumption = entry.consumption || 0;
                            const rate = entry.rate || 0;
                            const amount = consumption * rate;
                            return `
                                <tr>
                                    <td>${month}</td>
                                    <td style="text-align: right;">${consumption.toFixed(2)}</td>
                                    <td style="text-align: right;">₱${rate.toFixed(4)}</td>
                                    <td style="text-align: right;">₱${amount.toFixed(2)}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>
        
        <!-- ARN (Acquirer Reference Number) with QR Code -->
        <div style="margin-top: 15px; padding-top: 10px; border-top: 2px solid #000; text-align: center;">
            <div style="font-size: 9px; margin-bottom: 5px; color: #666;">Acquirer Reference Number</div>
            <div style="font-size: 14px; font-weight: bold; font-family: monospace; letter-spacing: 1px; margin-bottom: 10px;">${arn}</div>
            <div id="qrcode_${arn}" style="display: flex; justify-content: center; margin: 10px 0;"></div>
        </div>
    </div>
    <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
    <script>
        // Generate QR code for ARN
        new QRCode(document.getElementById('qrcode_${arn}'), {
            text: '${arn}',
            width: 100,
            height: 100,
            colorDark: '#000000',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
        });
    </script>
</body>
</html>
    `;
}

/**
 * Generate and download receipt as PDF/HTML
 */
export async function generateReceipt(db, userData, readingData, billingSettings) {
    // Load charges from Firestore
    const charges = await loadChargesFromFirestore(db);
    
    // Calculate per kWh rate (excluding fixed monthly charges)
    let perKwhRate = 0;
    for (const [field, value] of Object.entries(charges)) {
        if (!fixedMonthlyCharges.includes(field) && typeof value === 'number') {
            perKwhRate += value;
        }
    }
    
    // Calculate total amount with proper rounding
    const kwhUsed = readingData.consumption || 0;
    let totalAmount = 0;
    
    // Calculate each charge individually and round to 2 decimal places before adding
    for (const [field, rate] of Object.entries(charges)) {
        if (typeof rate === 'number' && rate > 0) {
            if (fixedMonthlyCharges.includes(field)) {
                // Fixed monthly charges are not multiplied by kWh
                totalAmount += rate;
            } else {
                // Per kWh charges: multiply by consumption and round to 2 decimals
                const chargeAmount = Math.round((rate * kwhUsed) * 100) / 100;
                totalAmount += chargeAmount;
            }
        }
    }
    
    // Round final total to 2 decimal places
    totalAmount = Math.round(totalAmount * 100) / 100;
    
    // Prepare receipt data
    const recordedAt = readingData.recordedAt instanceof Date 
        ? readingData.recordedAt 
        : (readingData.recordedAt?.toDate ? readingData.recordedAt.toDate() : new Date());
    
    const dueDate = calculateDueDate(recordedAt);
    
    // Calculate period dates (approximate based on reading date)
    const periodTo = new Date(recordedAt);
    const periodFrom = new Date(recordedAt);
    periodFrom.setDate(periodFrom.getDate() - 30);
    
    // Check if ARN already exists for this reading
    let arn = '';
    try {
        const readingId = readingData.id || `${userData.uid}_${recordedAt.getTime()}`;
        const arnDoc = await getDoc(doc(db, 'receipts', readingId));
        
        if (arnDoc.exists()) {
            // ARN already exists, use it
            arn = arnDoc.data().arn;
        } else {
            // Generate new ARN
            arn = generateARN(userData.accountNumber, recordedAt);
            
            // Save ARN to Firestore with default values for undefined fields
            await setDoc(doc(db, 'receipts', readingId), {
                arn: arn,
                userId: userData.uid || '',
                accountNumber: userData.accountNumber || '',
                meterNumber: userData.meterNumber || '',
                billingPeriod: formatMonthYear(recordedAt),
                totalAmount: totalAmount || 0,
                consumption: kwhUsed || 0,
                recordedAt: recordedAt,
                downloadedAt: new Date(),
                createdAt: new Date()
            });
        }
    } catch (err) {
        console.error('Failed to save/retrieve ARN:', err);
        // Generate ARN as fallback
        arn = generateARN(userData.accountNumber, recordedAt);
    }
    
    // Fetch consumption history for the last 3 months
    let consumptionHistory = [];
    try {
        const historyQuery = query(
            collection(db, 'consumptionHistory'),
            where('userId', '==', userData.uid),
            orderBy('recordedAt', 'desc'),
            limit(3)
        );
        const historySnapshot = await getDocs(historyQuery);
        consumptionHistory = historySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                date: data.recordedAt?.toDate ? data.recordedAt.toDate() : new Date(data.recordedAt),
                consumption: data.consumption || 0,
                rate: data.rate || 0
            };
        }).reverse(); // Reverse to show oldest first
    } catch (err) {
        console.error('Failed to load consumption history:', err);
    }
    
    const receiptData = {
        cooperativeName: billingSettings?.cooperativeName || 'CEBU ELECTRICAL COOPERATIVE INC.',
        accountNumber: userData.accountNumber || userData.uid?.substring(0, 10) || '',
        customerName: userData.displayName || 'Customer',
        customerAddress: userData.location?.address || userData.homeAddress || userData.homeCity || '',
        meterNumber: userData.meterNumber || '',
        billingPeriod: formatMonthYear(recordedAt),
        presentReading: readingData.currentReading || 0,
        previousReading: readingData.previousReading || 0,
        kwhUsed: kwhUsed,
        periodFrom: formatDate(periodFrom),
        periodTo: formatDate(periodTo),
        dueDate: formatDate(dueDate),
        numberOfDays: 30,
        charges: charges,
        totalAmount: totalAmount,
        perKwhRate: perKwhRate,
        recordedAt: recordedAt,
        consumptionHistory: consumptionHistory,
        arn: arn
    };
    
    // Generate HTML
    const html = generateReceiptHTML(receiptData);
    
    // Create blob and download
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    
    // Open in new window for printing/saving
    const printWindow = window.open(url, '_blank');
    if (printWindow) {
        printWindow.onload = () => {
            // Auto-trigger print dialog
            setTimeout(() => {
                printWindow.print();
            }, 500);
        };
    } else {
        // Fallback: download as file
        const a = document.createElement('a');
        a.href = url;
        a.download = `receipt_${userData.displayName || 'customer'}_${formatMonthYear(recordedAt).replace(' ', '_')}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }
    
    URL.revokeObjectURL(url);
}

/**
 * Open receipt preview modal
 */
export async function previewReceipt(db, userData, readingData, billingSettings) {
    // Load charges from Firestore
    const charges = await loadChargesFromFirestore(db);
    
    // Calculate per kWh rate
    let perKwhRate = 0;
    for (const [field, value] of Object.entries(charges)) {
        if (!fixedMonthlyCharges.includes(field) && typeof value === 'number') {
            perKwhRate += value;
        }
    }
    
    const kwhUsed = readingData.consumption || 0;
    let totalAmount = 0;
    
    // Calculate each charge individually and round to 2 decimal places before adding
    for (const [field, rate] of Object.entries(charges)) {
        if (typeof rate === 'number' && rate > 0) {
            if (fixedMonthlyCharges.includes(field)) {
                // Fixed monthly charges are not multiplied by kWh
                totalAmount += rate;
            } else {
                // Per kWh charges: multiply by consumption and round to 2 decimals
                const chargeAmount = Math.round((rate * kwhUsed) * 100) / 100;
                totalAmount += chargeAmount;
            }
        }
    }
    
    // Round final total to 2 decimal places
    totalAmount = Math.round(totalAmount * 100) / 100;
    
    const recordedAt = readingData.recordedAt instanceof Date 
        ? readingData.recordedAt 
        : (readingData.recordedAt?.toDate ? readingData.recordedAt.toDate() : new Date());
    
    const dueDate = calculateDueDate(recordedAt);
    const periodTo = new Date(recordedAt);
    const periodFrom = new Date(recordedAt);
    periodFrom.setDate(periodFrom.getDate() - 30);
    
    // Check if ARN already exists for this reading
    let arn = '';
    try {
        const readingId = readingData.id || `${userData.uid}_${recordedAt.getTime()}`;
        const arnDoc = await getDoc(doc(db, 'receipts', readingId));
        
        if (arnDoc.exists()) {
            // ARN already exists, use it
            arn = arnDoc.data().arn;
        } else {
            // Generate new ARN
            arn = generateARN(userData.accountNumber, recordedAt);
            
            // Save ARN to Firestore with default values for undefined fields
            await setDoc(doc(db, 'receipts', readingId), {
                arn: arn,
                userId: userData.uid || '',
                accountNumber: userData.accountNumber || '',
                meterNumber: userData.meterNumber || '',
                billingPeriod: formatMonthYear(recordedAt),
                totalAmount: totalAmount || 0,
                consumption: kwhUsed || 0,
                recordedAt: recordedAt,
                downloadedAt: new Date(),
                createdAt: new Date()
            });
        }
    } catch (err) {
        console.error('Failed to save/retrieve ARN:', err);
        // Generate ARN as fallback
        arn = generateARN(userData.accountNumber, recordedAt);
    }
    
    // Fetch consumption history for the last 3 months
    let consumptionHistory = [];
    try {
        const historyQuery = query(
            collection(db, 'consumptionHistory'),
            where('userId', '==', userData.uid),
            orderBy('recordedAt', 'desc'),
            limit(3)
        );
        const historySnapshot = await getDocs(historyQuery);
        consumptionHistory = historySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                date: data.recordedAt?.toDate ? data.recordedAt.toDate() : new Date(data.recordedAt),
                consumption: data.consumption || 0,
                rate: data.rate || 0
            };
        }).reverse(); // Reverse to show oldest first
    } catch (err) {
        console.error('Failed to load consumption history:', err);
    }
    
    const receiptData = {
        cooperativeName: billingSettings?.cooperativeName || 'CEBU ELECTRICAL COOPERATIVE INC.',
        accountNumber: userData.accountNumber || userData.uid?.substring(0, 10) || '',
        customerName: userData.displayName || 'Customer',
        customerAddress: userData.location?.address || userData.homeAddress || userData.homeCity || '',
        meterNumber: userData.meterNumber || '',
        billingPeriod: formatMonthYear(recordedAt),
        presentReading: readingData.currentReading || 0,
        previousReading: readingData.previousReading || 0,
        kwhUsed: kwhUsed,
        periodFrom: formatDate(periodFrom),
        periodTo: formatDate(periodTo),
        dueDate: formatDate(dueDate),
        numberOfDays: 30,
        charges: charges,
        totalAmount: totalAmount,
        perKwhRate: perKwhRate,
        recordedAt: recordedAt,
        consumptionHistory: consumptionHistory,
        arn: arn
    };
    
    return { receiptData, html: generateReceiptHTML(receiptData) };
}

// Export for use in main page
export { loadChargesFromFirestore, chargeLabels, chargeCategories, fixedMonthlyCharges };
