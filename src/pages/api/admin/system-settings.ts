import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '../../../lib/db';
import formidable, { File } from 'formidable';
import fs from 'fs';
import path from 'path';

export const config = {
  api: {
    bodyParser: false,
  },
};

// Helper: Verify session and get username
async function verifySessionFromDB(hash: string): Promise<string | null> {
  try {
    const rows = await query(
      'SELECT username, expires_at FROM admin_sessions WHERE hash = ? LIMIT 1',
      [hash]
    ) as { username: string; expires_at: string }[];
    
    if (rows && rows.length > 0) {
      const expires = new Date(rows[0].expires_at);
      if (expires > new Date()) {
        return rows[0].username;
      }
    }
    return null;
  } catch (err) {
    console.error('Session verification error:', err);
    return null;
  }
}

// Helper: Get user permissions
async function getUserPermissions(username: string): Promise<string[]> {
  try {
    const admins = await query(
      'SELECT id FROM admins WHERE username = ? LIMIT 1',
      [username]
    ) as any[];
    
    if (!admins || admins.length === 0) return [];
    
    const adminId = admins[0].id;
    
    const permissions = await query(`
      SELECT DISTINCT p.module, p.action 
      FROM permissions p
      INNER JOIN role_permissions rp ON p.id = rp.permission_id
      INNER JOIN admin_roles ar ON rp.role_id = ar.role_id
      WHERE ar.admin_id = ?
    `, [adminId]) as any[];
    
    return permissions.map((p: any) => `${p.module}_${p.action}`);
  } catch (err) {
    console.error('Get permissions error:', err);
    return [];
  }
}

// Helper: Parse form data
function parseForm(req: NextApiRequest): Promise<{ fields: formidable.Fields; files: formidable.Files }> {
  return new Promise((resolve, reject) => {
    const uploadDir = path.join(process.cwd(), 'public', 'uploads', 'branding');
    
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    
    const form = formidable({
      uploadDir,
      keepExtensions: true,
      maxFileSize: 5 * 1024 * 1024, // 5MB
      filename: (name, ext) => {
        return `${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`;
      },
    });
    
    form.parse(req, (err, fields, files) => {
      if (err) reject(err);
      else resolve({ fields, files });
    });
  });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { hash } = req.query;
  
  if (!hash || typeof hash !== 'string') {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  const username = await verifySessionFromDB(hash);
  if (!username) {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
  
  const permissions = await getUserPermissions(username);
  
  try {
    if (req.method === 'GET') {
      // Check view permission
      if (!permissions.includes('global-config_view')) {
        return res.status(403).json({ error: 'No permission to view global config' });
      }
      
      // Fetch system settings
      const settings = await query('SELECT * FROM system_settings WHERE id = 1') as any[];
      
      if (settings.length === 0) {
        return res.status(404).json({ error: 'System settings not found' });
      }
      
      return res.status(200).json({ settings: settings[0] });
      
    } else if (req.method === 'PUT') {
      // Check edit permission
      if (!permissions.includes('global-config_edit')) {
        return res.status(403).json({ error: 'No permission to edit global config' });
      }
      
      // Parse form data (supports file uploads for logo/favicon)
      const { fields, files } = await parseForm(req);
      
      // Extract fields
      const site_name = Array.isArray(fields.site_name) ? fields.site_name[0] : fields.site_name;
      const site_tagline = Array.isArray(fields.site_tagline) ? fields.site_tagline[0] : fields.site_tagline;
      const site_url = Array.isArray(fields.site_url) ? fields.site_url[0] : fields.site_url;
      const company_name = Array.isArray(fields.company_name) ? fields.company_name[0] : fields.company_name;
      const company_registration_no = Array.isArray(fields.company_registration_no) ? fields.company_registration_no[0] : fields.company_registration_no;
      const company_tin = Array.isArray(fields.company_tin) ? fields.company_tin[0] : fields.company_tin;
      const company_brn = Array.isArray(fields.company_brn) ? fields.company_brn[0] : fields.company_brn;
      const company_ssm_no = Array.isArray(fields.company_ssm_no) ? fields.company_ssm_no[0] : fields.company_ssm_no;
      const company_sst_registration_no = Array.isArray(fields.company_sst_registration_no) ? fields.company_sst_registration_no[0] : fields.company_sst_registration_no;
      const company_msic = Array.isArray(fields.company_msic) ? fields.company_msic[0] : fields.company_msic;
      const company_additional_account_id = Array.isArray(fields.company_additional_account_id) ? fields.company_additional_account_id[0] : fields.company_additional_account_id;
      const company_ttx_number = Array.isArray(fields.company_ttx_number) ? fields.company_ttx_number[0] : fields.company_ttx_number;
      const company_country_subentity_code = Array.isArray(fields.company_country_subentity_code) ? fields.company_country_subentity_code[0] : fields.company_country_subentity_code;
      const company_address_line1 = Array.isArray(fields.company_address_line1) ? fields.company_address_line1[0] : fields.company_address_line1;
      const company_address_line2 = Array.isArray(fields.company_address_line2) ? fields.company_address_line2[0] : fields.company_address_line2;
      const company_address_line3 = Array.isArray(fields.company_address_line3) ? fields.company_address_line3[0] : fields.company_address_line3;
      const company_city = Array.isArray(fields.company_city) ? fields.company_city[0] : fields.company_city;
      const company_state = Array.isArray(fields.company_state) ? fields.company_state[0] : fields.company_state;
      const company_postcode = Array.isArray(fields.company_postcode) ? fields.company_postcode[0] : fields.company_postcode;
      const company_country = Array.isArray(fields.company_country) ? fields.company_country[0] : fields.company_country;
      const company_phone = Array.isArray(fields.company_phone) ? fields.company_phone[0] : fields.company_phone;
      const company_phone_alt = Array.isArray(fields.company_phone_alt) ? fields.company_phone_alt[0] : fields.company_phone_alt;
      const company_email = Array.isArray(fields.company_email) ? fields.company_email[0] : fields.company_email;
      const company_website = Array.isArray(fields.company_website) ? fields.company_website[0] : fields.company_website;
      const primary_color = Array.isArray(fields.primary_color) ? fields.primary_color[0] : fields.primary_color;
      const secondary_color = Array.isArray(fields.secondary_color) ? fields.secondary_color[0] : fields.secondary_color;
      const email_from_name = Array.isArray(fields.email_from_name) ? fields.email_from_name[0] : fields.email_from_name;
      const email_from_address = Array.isArray(fields.email_from_address) ? fields.email_from_address[0] : fields.email_from_address;
      const email_footer_text = Array.isArray(fields.email_footer_text) ? fields.email_footer_text[0] : fields.email_footer_text;
      const date_format = Array.isArray(fields.date_format) ? fields.date_format[0] : fields.date_format;
      const time_format = Array.isArray(fields.time_format) ? fields.time_format[0] : fields.time_format;
      const timezone = Array.isArray(fields.timezone) ? fields.timezone[0] : fields.timezone;
      const currency = Array.isArray(fields.currency) ? fields.currency[0] : fields.currency;
      const currency_symbol = Array.isArray(fields.currency_symbol) ? fields.currency_symbol[0] : fields.currency_symbol;
      const facebook_url = Array.isArray(fields.facebook_url) ? fields.facebook_url[0] : fields.facebook_url;
      const tiktok_url = Array.isArray(fields.tiktok_url) ? fields.tiktok_url[0] : fields.tiktok_url;
      const whatsapp_number = Array.isArray(fields.whatsapp_number) ? fields.whatsapp_number[0] : fields.whatsapp_number;
      const contact_email = Array.isArray(fields.contact_email) ? fields.contact_email[0] : fields.contact_email;
      const linkedin_url = Array.isArray(fields.linkedin_url) ? fields.linkedin_url[0] : fields.linkedin_url;
      const twitter_url = Array.isArray(fields.twitter_url) ? fields.twitter_url[0] : fields.twitter_url;
      const maintenance_mode = Array.isArray(fields.maintenance_mode) ? fields.maintenance_mode[0] : fields.maintenance_mode;
      const maintenance_message = Array.isArray(fields.maintenance_message) ? fields.maintenance_message[0] : fields.maintenance_message;
      
      // Handle file uploads
      let logo_path: string | undefined;
      let favicon_path: string | undefined;
      
      if (files.logo) {
        const logoFile = Array.isArray(files.logo) ? files.logo[0] : files.logo;
        logo_path = `/uploads/branding/${path.basename(logoFile.filepath)}`;
      }
      
      if (files.favicon) {
        const faviconFile = Array.isArray(files.favicon) ? files.favicon[0] : files.favicon;
        favicon_path = `/uploads/branding/${path.basename(faviconFile.filepath)}`;
      }
      
      // Build update query
      const updateFields: string[] = [];
      const updateValues: any[] = [];
      
      if (site_name !== undefined) {
        updateFields.push('site_name = ?');
        updateValues.push(site_name);
      }
      if (site_tagline !== undefined) {
        updateFields.push('site_tagline = ?');
        updateValues.push(site_tagline);
      }
      if (site_url !== undefined) {
        updateFields.push('site_url = ?');
        updateValues.push(site_url);
      }
      if (company_name !== undefined) {
        updateFields.push('company_name = ?');
        updateValues.push(company_name);
      }
      if (company_registration_no !== undefined) {
        updateFields.push('company_registration_no = ?');
        updateValues.push(company_registration_no);
      }
      if (company_tin !== undefined) {
        updateFields.push('company_tin = ?');
        updateValues.push(company_tin || null);
      }
      if (company_brn !== undefined) {
        updateFields.push('company_brn = ?');
        updateValues.push(company_brn || null);
      }
      if (company_ssm_no !== undefined) {
        updateFields.push('company_ssm_no = ?');
        updateValues.push(company_ssm_no || null);
      }
      if (company_sst_registration_no !== undefined) {
        updateFields.push('company_sst_registration_no = ?');
        updateValues.push(company_sst_registration_no || null);
      }
      if (company_msic !== undefined) {
        updateFields.push('company_msic = ?');
        updateValues.push(company_msic || null);
      }
      if (company_additional_account_id !== undefined) {
        updateFields.push('company_additional_account_id = ?');
        updateValues.push(company_additional_account_id || null);
      }
      if (company_ttx_number !== undefined) {
        updateFields.push('company_ttx_number = ?');
        updateValues.push(company_ttx_number || null);
      }
      if (company_address_line1 !== undefined) {
        updateFields.push('company_address_line1 = ?');
        updateValues.push(company_address_line1);
      }
      if (company_address_line2 !== undefined) {
        updateFields.push('company_address_line2 = ?');
        updateValues.push(company_address_line2);
      }
      if (company_address_line3 !== undefined) {
        updateFields.push('company_address_line3 = ?');
        updateValues.push(company_address_line3 || null);
      }
      if (company_city !== undefined) {
        updateFields.push('company_city = ?');
        updateValues.push(company_city || null);
      }
      if (company_state !== undefined) {
        updateFields.push('company_state = ?');
        updateValues.push(company_state || null);
      }
      if (company_postcode !== undefined) {
        updateFields.push('company_postcode = ?');
        updateValues.push(company_postcode || null);
      }
      if (company_country !== undefined) {
        updateFields.push('company_country = ?');
        updateValues.push(company_country || null);
      }
      if (company_country_subentity_code !== undefined) {
        updateFields.push('company_country_subentity_code = ?');
        updateValues.push(company_country_subentity_code || null);
      }
      if (company_phone !== undefined) {
        updateFields.push('company_phone = ?');
        updateValues.push(company_phone);
      }
      if (company_phone_alt !== undefined) {
        updateFields.push('company_phone_alt = ?');
        updateValues.push(company_phone_alt || null);
      }
      if (company_email !== undefined) {
        updateFields.push('company_email = ?');
        updateValues.push(company_email);
      }
      if (company_website !== undefined) {
        updateFields.push('company_website = ?');
        updateValues.push(company_website);
      }
      if (logo_path !== undefined) {
        updateFields.push('logo_path = ?');
        updateValues.push(logo_path);
      }
      if (favicon_path !== undefined) {
        updateFields.push('favicon_path = ?');
        updateValues.push(favicon_path);
      }
      if (primary_color !== undefined) {
        updateFields.push('primary_color = ?');
        updateValues.push(primary_color);
      }
      if (secondary_color !== undefined) {
        updateFields.push('secondary_color = ?');
        updateValues.push(secondary_color);
      }
      if (email_from_name !== undefined) {
        updateFields.push('email_from_name = ?');
        updateValues.push(email_from_name);
      }
      if (email_from_address !== undefined) {
        updateFields.push('email_from_address = ?');
        updateValues.push(email_from_address);
      }
      if (email_footer_text !== undefined) {
        updateFields.push('email_footer_text = ?');
        updateValues.push(email_footer_text);
      }
      if (date_format !== undefined) {
        updateFields.push('date_format = ?');
        updateValues.push(date_format);
      }
      if (time_format !== undefined) {
        updateFields.push('time_format = ?');
        updateValues.push(time_format);
      }
      if (timezone !== undefined) {
        updateFields.push('timezone = ?');
        updateValues.push(timezone);
      }
      if (currency !== undefined) {
        updateFields.push('currency = ?');
        updateValues.push(currency);
      }
      if (currency_symbol !== undefined) {
        updateFields.push('currency_symbol = ?');
        updateValues.push(currency_symbol);
      }
      if (facebook_url !== undefined) {
        updateFields.push('facebook_url = ?');
        updateValues.push(facebook_url || null);
      }
      if (tiktok_url !== undefined) {
        updateFields.push('tiktok_url = ?');
        updateValues.push(tiktok_url || null);
      }
      if (whatsapp_number !== undefined) {
        updateFields.push('whatsapp_number = ?');
        updateValues.push(whatsapp_number || null);
      }
      if (contact_email !== undefined) {
        updateFields.push('contact_email = ?');
        updateValues.push(contact_email || null);
      }
      if (linkedin_url !== undefined) {
        updateFields.push('linkedin_url = ?');
        updateValues.push(linkedin_url || null);
      }
      if (twitter_url !== undefined) {
        updateFields.push('twitter_url = ?');
        updateValues.push(twitter_url || null);
      }
      if (maintenance_mode !== undefined) {
        updateFields.push('maintenance_mode = ?');
        updateValues.push(maintenance_mode === '1' || maintenance_mode === 'true' ? 1 : 0);
      }
      if (maintenance_message !== undefined) {
        updateFields.push('maintenance_message = ?');
        updateValues.push(maintenance_message || null);
      }
      
      // Get admin ID for updated_by
      const admins = await query('SELECT id FROM admins WHERE username = ? LIMIT 1', [username]) as any[];
      const adminId = admins[0]?.id || null;
      
      updateFields.push('updated_by = ?');
      updateValues.push(adminId);
      
      if (updateFields.length === 0) {
        return res.status(400).json({ error: 'No fields to update' });
      }
      
      // Update system settings
      await query(
        `UPDATE system_settings SET ${updateFields.join(', ')} WHERE id = 1`,
        updateValues
      );
      
      // Fetch updated settings
      const updatedSettings = await query('SELECT * FROM system_settings WHERE id = 1') as any[];
      
      return res.status(200).json({ 
        message: 'System settings updated successfully',
        settings: updatedSettings[0]
      });
      
    } else {
      return res.status(405).json({ error: 'Method not allowed' });
    }
    
  } catch (error) {
    console.error('System settings API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
