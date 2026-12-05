import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Category, Subcategory } from '@prisma/client';

@Controller('dashboard')
@UseGuards(JwtAuthGuard)
export class DashboardController {
  constructor(private dashboardService: DashboardService) {}

  @Get('stock')
  getStock(@Query('from') from?: string, @Query('to') to?: string) {
    return this.dashboardService.getStock(from, to);
  }

  @Get('production')
  getProduction(@Query('from') from?: string, @Query('to') to?: string) {
    return this.dashboardService.getProduction(from, to);
  }

  @Get('evolution')
  getEvolution(@Query('from') from?: string, @Query('to') to?: string) {
    return this.dashboardService.getEvolution(from, to);
  }

  @Get('by-subcategory')
  getBySubcategory(@Query('from') from?: string, @Query('to') to?: string) {
    return this.dashboardService.getBySubcategory(from, to);
  }

  @Get('performance')
  getPerformance(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('limit') limit?: string,
  ) {
    return this.dashboardService.getPerformance(from, to, Number(limit) || 10);
  }  

  @Get('records')
  getRecords(
    @Query('page') page?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('category') category?: Category,
    @Query('subcategory') subcategory?: Subcategory,
    @Query('materialId') materialId?: string,
  ) {
    return this.dashboardService.getRecords({
      page: Number(page) || 1,
      from,
      to,
      category,
      subcategory,
      materialId,
    });
  }

  @Get('materials')
  getMaterials() {
    return this.dashboardService.getMaterials();
  }

  
}