import { Controller, Get } from '@nestjs/common';

import { AdminArea, Can } from './admin.decorators.js';
import { AdminDashboardService, type DashboardView } from './admin-dashboard.service.js';

@AdminArea()
@Controller('admin/dashboard')
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  /** Everything the dashboard home shows, in one call. */
  @Can('dashboard.view')
  @Get()
  overview(): Promise<DashboardView> {
    return this.dashboard.overview();
  }
}
