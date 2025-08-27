// Netlify Function: money (lean columns: Type, Date, Amount, Description, Debt_Balance, Savings_Balance)
const { google } = require('googleapis');

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];
const SHEET_ID = process.env.GOOGLE_SHEETS_ID;
const RANGE_WRITE = process.env.GOOGLE_SHEETS_RANGE || 'Sheet1!A:F';   // header row A1:F1
const RANGE_READ  = process.env.GOOGLE_SHEETS_GET_RANGE || 'Sheet1!A2:F';

function getSheets() {
  const auth = new google.auth.JWT(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    null,
    (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    SCOPES
  );
  return google.sheets({ version: 'v4', auth });
}

exports.handler = async (event) => {
  const sheets = getSheets();
  const cors = {
    'Access-Control-Allow-Origin': '*', // optionally lock to your Netlify domain
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: cors, body: '' };

  try {
    if (event.httpMethod === 'POST') {
      const b = JSON.parse(event.body || '{}');
      // Expect only the lean fields
      const row = [
        b.type || '',
        b.date || '',
        b.amount ?? '',
        b.description || '',
        b.debt_balance ?? '',
        b.savings_balance ?? ''
      ];
      await sheets.spreadsheets.values.append({
        spreadsheetId: SHEET_ID,
        range: RANGE_WRITE,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [row] },
      });
      return { statusCode: 200, headers: cors, body: JSON.stringify({ ok: true }) };
    }

    if (event.httpMethod === 'GET') {
      const resp = await sheets.spreadsheets.values.get({
        spreadsheetId: SHEET_ID,
        range: RANGE_READ,
      });
      const values = resp.data.values || [];
      const rows = values.map(c => ({
        type: c[0] || '',
        date: c[1] || '',
        amount: parseFloat(c[2] || '0'),
        description: c[3] || '',
        debt_balance: c[4] !== undefined ? parseFloat(c[4] || '0') : '',
        savings_balance: c[5] !== undefined ? parseFloat(c[5] || '0') : ''
      }));
      return { statusCode: 200, headers: cors, body: JSON.stringify({ rows }) };
    }

    return { statusCode: 405, headers: cors, body: 'Method Not Allowed' };
  } catch (err) {
    return { statusCode: 500, headers: cors, body: JSON.stringify({ error: String(err) }) };
  }
};
