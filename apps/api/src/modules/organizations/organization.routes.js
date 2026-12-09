import { Router } from 'express';
import { organizationSchema } from '@eventora/shared';
import { tenant } from '../../middleware/auth.js';
import { OrganizationModel } from './organization.model.js';
export const organizationRoutes = Router();
organizationRoutes.put('/me', async (req, res) => {
  const input = organizationSchema.omit({ password: true, email: true }).parse(req.body);
  res.json({
    data: await OrganizationModel.findByIdAndUpdate(
      tenant(req),
      { $set: input },
      { returnDocument: 'after' },
    ),
  });
});
