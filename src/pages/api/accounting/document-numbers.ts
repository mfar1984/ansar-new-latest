import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { module, type } = req.query;

      // If module and type are provided, fetch specific document number
      if (module && type) {
        const result: any = await query(
          'SELECT * FROM accounting_document_numbers WHERE module = ? AND type = ? LIMIT 1',
          [module, type]
        );

        if (result.length === 0) {
          return res.status(404).json({
            success: false,
            message: 'Document number not found',
          });
        }

        return res.status(200).json({
          success: true,
          next_number: result[0].next_number,
          prefix: result[0].prefix,
          padding: result[0].padding,
          document_number_label: result[0].document_number_label,
        });
      }

      // Fetch all document numbers
      const documentNumbers = await query(`
        SELECT * FROM accounting_document_numbers
        ORDER BY
          FIELD(module, 'AP', 'AR', 'CASH', 'GENERAL LEDGER', 'PURCHASES', 'SALES', 'STOCK'),
          id
      `);

      return res.status(200).json({
        success: true,
        documentNumbers,
      });
    } catch (error) {
      console.error('Error fetching document numbers:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch document numbers',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, prefix, next_number } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Missing required field: id',
        });
      }

      // Validate: At least one field must be provided
      if (!prefix && !next_number) {
        return res.status(400).json({
          success: false,
          message: 'At least one field (prefix or next_number) must be provided',
        });
      }

      // Get current config
      const currentConfig: any = await query(
        'SELECT prefix, next_number, padding FROM accounting_document_numbers WHERE id = ?',
        [id]
      );

      if (currentConfig.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Document number configuration not found',
        });
      }

      const current = currentConfig[0];
      let newPrefix = prefix !== undefined ? prefix : current.prefix;
      let newNextNumber = next_number !== undefined ? next_number : current.next_number;
      let newPadding = current.padding;

      // Validate prefix format (if provided)
      if (prefix !== undefined) {
        // Prefix can contain: letters, numbers, dash, slash, underscore, space
        if (!/^[A-Za-z0-9\-\/_ ]+$/.test(prefix)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid prefix format. Allowed characters: letters, numbers, dash, slash, underscore, space',
          });
        }

        // If prefix changed, rebuild next_number
        if (prefix !== current.prefix) {
          // Extract numeric part from current next_number
          const numericPart = current.next_number.substring(current.prefix.length);
          newNextNumber = prefix + numericPart;
        }
      }

      // Validate next_number format (if provided)
      if (next_number !== undefined) {
        // next_number must start with prefix
        if (!next_number.startsWith(newPrefix)) {
          return res.status(400).json({
            success: false,
            message: `Invalid format. Next number must start with prefix: ${newPrefix}`,
          });
        }

        // Extract numeric part
        const numericPart = next_number.substring(newPrefix.length);

        // Validate numeric part contains only digits
        if (!/^\d+$/.test(numericPart)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid format. Number part must contain only digits (e.g., ATSB-2025-0001)',
          });
        }

        // Update padding based on numeric part length
        newPadding = numericPart.length;
      }

      // Update the document number
      await query(
        'UPDATE accounting_document_numbers SET prefix = ?, next_number = ?, padding = ?, updated_at = NOW() WHERE id = ?',
        [newPrefix, newNextNumber, newPadding, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Document number updated successfully',
        data: {
          prefix: newPrefix,
          next_number: newNextNumber,
          padding: newPadding,
        },
      });
    } catch (error) {
      console.error('Error updating document number:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update document number',
      });
    }
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

