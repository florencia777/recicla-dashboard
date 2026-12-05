import { Injectable } from '@nestjs/common';
import { Category, Subcategory } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  // Helper reutilizable: devuelve el filtro de fechas, o undefined si no hay from/to
  private buildDateFilter(from?: string, to?: string) {
    if (!from && !to) return undefined;
    return {
      ...(from && { gte: new Date(from) }),
      ...(to && { lte: new Date(to) }),
    };
  }

  async getProduction(from?: string, to?: string) {
    const result = await this.prisma.stockRecord.aggregate({
      where: {
        date: this.buildDateFilter(from, to),
        material: { category: Category.MP },
      },
      _sum: { consumption: true, income: true },
    });

    const consumption = result._sum.consumption ?? 0;
    const income = result._sum.income ?? 0;
    const efficiency = income > 0 ? (consumption / income) * 100 : 0;

    return { production: consumption, efficiency };
  }

  async getStock(from?: string, to?: string) {
    const records = await this.prisma.stockRecord.findMany({
      where: { date: this.buildDateFilter(from, to) },
      orderBy: [{ materialId: 'asc' }, { date: 'desc' }],
      distinct: ['materialId'],
      include: { material: true },
    });

    const totals = { MP: 0, SEMI: 0, PT: 0 };
    for (const record of records) {
      totals[record.material.category] += record.stock;
    }

    return totals;
  }

  async getEvolution(from?: string, to?: string) {
    const stockRecords = await this.prisma.stockRecord.findMany({
      where: { date: this.buildDateFilter(from, to) },
      orderBy: { date: 'asc' },
      select: { date: true, stock: true, material: { select: { category: true } } },
    });

    const byDate = new Map<string, { date: string; MP: number; SEMI: number; PT: number }>();

    for (const record of stockRecords) {
      const key = record.date.toISOString().slice(0, 10);

      if (!byDate.has(key)) {
        byDate.set(key, { date: key, MP: 0, SEMI: 0, PT: 0 });
      }

      const day = byDate.get(key)!;
      day[record.material.category] += record.stock;
    }

    return Array.from(byDate.values());
  }

  private async getMaterialTotals(from?: string, to?: string) {
    const totals = await this.prisma.stockRecord.groupBy({
      by: ['materialId'],
      where: {
        date: this.buildDateFilter(from, to),
        material: { category: Category.MP },
      },
      _sum: { income: true, consumption: true },
    });

    const materials = await this.prisma.material.findMany({
      where: { id: { in: totals.map((t) => t.materialId) } },
    });

    const materialsById = new Map(materials.map((material) => [material.id, material]));

    const result: { material: (typeof materials)[number]; income: number; consumption: number }[] = [];

    for (const total of totals) {
      const material = materialsById.get(total.materialId);
      if (!material) continue; // por seguridad, no debería pasar

      result.push({
        material,
        income: total._sum.income ?? 0,
        consumption: total._sum.consumption ?? 0,
      });
    }

    return result;
  }

  async getBySubcategory(from?: string, to?: string) {
    const materialTotals = await this.getMaterialTotals(from, to);

    const bySubcategory = new Map<string, { subcategory: string; income: number; consumption: number }>();

    for (const item of materialTotals) {
      const key = item.material.subcategory;

      if (!bySubcategory.has(key)) {
        bySubcategory.set(key, { subcategory: key, income: 0, consumption: 0 });
      }

      const group = bySubcategory.get(key)!;
      group.income += item.income;
      group.consumption += item.consumption;
    }

    return Array.from(bySubcategory.values());
  }

  async getPerformance(from?: string, to?: string, limit = 10) {
    const materialTotals = await this.getMaterialTotals(from, to);

    return materialTotals
      .map((item) => ({
        code: item.material.code,
        name: item.material.name,
        subcategory: item.material.subcategory,
        income: item.income,
        consumption: item.consumption,
        yield: item.income > 0 ? (item.consumption / item.income) * 100 : 0,
      }))
      .sort((a, b) => b.income - a.income)
      .slice(0, limit);
  }

  async getRecords(filters: {
    page?: number;
    from?: string;
    to?: string;
    category?: Category;
    subcategory?: Subcategory;
    materialId?: string;
  }) {
    const pageSize = 50;
    const page = filters.page && filters.page > 0 ? filters.page : 1;

    const where = {
      date: this.buildDateFilter(filters.from, filters.to),
      material: {
        category: filters.category,
        subcategory: filters.subcategory,
        id: filters.materialId,
      },
    };

    const [records, total] = await Promise.all([
      this.prisma.stockRecord.findMany({
        where,
        orderBy: { date: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { material: true },
      }),
      this.prisma.stockRecord.count({ where }),
    ]);

    const data = records.map((record) => ({
      date: record.date.toISOString().slice(0, 10),
      code: record.material.code,
      name: record.material.name,
      category: record.material.category,
      subcategory: record.material.subcategory,
      income: record.income,
      consumption: record.consumption,
      stock: record.stock,
    }));

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getMaterials() {
    return this.prisma.material.findMany({
      select: { id: true, code: true, name: true, category: true, subcategory: true },
      orderBy: { name: 'asc' },
    });
  }

  
}