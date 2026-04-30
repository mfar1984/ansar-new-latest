import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import { validateTIN } from '@/lib/lhdn-myinvois';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  try {
    const { tin, idType, idValue } = req.body;

    if (!tin || !idType || !idValue) {
      return res.status(400).json({
        success: false,
        error: 'TIN, idType, and idValue are required'
      });
    }

    // Validate idType
    const validIdTypes = ['NRIC', 'PASSPORT', 'BRN', 'ARMY'];
    if (!validIdTypes.includes(idType)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid idType. Must be NRIC, PASSPORT, BRN, or ARMY'
      });
    }

    // Fetch ERP MyInvoice credentials
    const credentials = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1 AND is_active = TRUE') as any[];

    if (credentials.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'ERP MyInvoice integration is not configured or inactive'
      });
    }

    const config = {
      client_id: credentials[0].client_id,
      client_secret_1: credentials[0].client_secret_1,
      client_secret_2: credentials[0].client_secret_2,
    };

    // Validate TIN
    const result = await validateTIN(tin, idType, idValue, config);
    return res.status(200).json({
      success: result.valid,
      data: result
    });
  } catch (error) {
    console.error('Error validating:', error);
    return res.status(500).json({
      success: false,
      error: 'Failed to validate'
    });
  }
}

