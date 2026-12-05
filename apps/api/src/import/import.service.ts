import { Injectable, Logger } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { PrismaService } from '../prisma/prisma.service';
import { Category, Subcategory, ImportStatus } from '@prisma/client';

interface MaterialBlock {
  code: string;
  name: string;
  startCol: number;
  headers: string[];
}

interface SheetConfig {
  sheetName: string;
  category: Category;
  subcategory?: Subcategory; // fija para hojas de PT; si no está, se infiere por nombre
  codeRow: number;
  nameRow: number;
  headerRow: number;
  dataStartRow: number;
  toneladas?: boolean; // true solo para semielaborados
}

const SHEET_CONFIGS: SheetConfig[] = [
  { sheetName: 'STOCK MP', category: Category.MP, codeRow: 3, nameRow: 4, headerRow: 5, dataStartRow: 6 },
  { sheetName: 'STOCK semielaborados', category: Category.SEMI, codeRow: 4, nameRow: 4, headerRow: 5, dataStartRow: 6, toneladas: true },
  { sheetName: 'STOCK PT PEAD', category: Category.PT, subcategory: Subcategory.PEAD, codeRow: 3, nameRow: 4, headerRow: 5, dataStartRow: 6 },
  { sheetName: 'STOCK PT PEBD', category: Category.PT, subcategory: Subcategory.PEBD, codeRow: 3, nameRow: 4, headerRow: 5, dataStartRow: 6 },
  { sheetName: 'STOCK PT PP', category: Category.PT, subcategory: Subcategory.PP, codeRow: 3, nameRow: 4, headerRow: 5, dataStartRow: 6 },
];

function extractNumber(value: ExcelJS.CellValue): number {
  if (typeof value === 'number') return value;
  if (value && typeof value === 'object' && 'result' in (value as any)) {
    const result = (value as any).result;
    return typeof result === 'number' ? result : 0;
  }
  return 0;
}

function inferSubcategory(name: string): Subcategory {
  const upper = name.toUpperCase();
  if (upper.includes('SOP') || upper.includes('FLAKE')) return Subcategory.PEAD;
  if (upper.includes('FILM') || upper.includes('STREECH') || upper.includes('STRETCH')) return Subcategory.PEBD;
  return Subcategory.PP; // TAPITA, RAFIA, ETIQUETA, etc.
}

@Injectable()
export class ImportService {
  private readonly logger = new Logger(ImportService.name);

  constructor(private prisma: PrismaService) {}

  async importExcel(buffer: Buffer, filename: string, userId: string) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as any);

    let totalRecords = 0;

    try {
      for (const config of SHEET_CONFIGS) {
        const worksheet = workbook.getWorksheet(config.sheetName);
        if (!worksheet) {
          this.logger.warn(`Hoja no encontrada: ${config.sheetName}`);
          continue;
        }
        totalRecords += await this.processSheet(worksheet, config);
      }

      await this.prisma.importLog.create({
        data: { filename, recordCount: totalRecords, userId, status: ImportStatus.SUCCESS },
      });

      return { success: true, recordCount: totalRecords };
    } catch (error) {
      await this.prisma.importLog.create({
        data: { filename, recordCount: totalRecords, userId, status: ImportStatus.ERROR },
      });
      throw error;
    }
  }

  private getMaterialBlocks(worksheet: ExcelJS.Worksheet, config: SheetConfig): MaterialBlock[] {
    const merges = (worksheet.model.merges || []) as string[];
    const blocks: MaterialBlock[] = [];

    for (const range of merges) {
      const [startRef, endRef] = range.split(':');
      const startCell = worksheet.getCell(startRef);
      const endCell = worksheet.getCell(endRef);

      if (Number(startCell.row) !== config.codeRow) continue;

      const rawCode = startCell.value;
      if (rawCode === null || rawCode === undefined || rawCode === '') continue;
      const code = String(rawCode).trim();
      if (code.toUpperCase() === 'TOTAL') continue;
      
      
      const startCol = Number(startCell.col);
      const endCol = Number(endCell.col);

      if (startCol === 1) continue;


      const nameCell = worksheet.getRow(config.nameRow).getCell(startCol);
      const name = String(nameCell.value ?? code).trim();

      const headers: string[] = [];
      for (let c = startCol; c <= endCol; c++) {
        const h = worksheet.getRow(config.headerRow).getCell(c).value;
        headers.push(String(h ?? '').trim().toUpperCase());
      }

      blocks.push({ code, name, startCol, headers });
    }

    return blocks.sort((a, b) => a.startCol - b.startCol);
  }

  private async processSheet(worksheet: ExcelJS.Worksheet, config: SheetConfig): Promise<number> {
    const blocks = this.getMaterialBlocks(worksheet, config);
    let count = 0;

    for (const block of blocks) {
      const subcategory = config.subcategory ?? inferSubcategory(block.name);

      const material = await this.prisma.material.upsert({
        where: { code_category: { code: block.code, category: config.category } },
        update: { name: block.name, subcategory },
        create: { code: block.code, name: block.name, category: config.category, subcategory },
      });

      const incomeIdx = block.headers.findIndex((h) => h.startsWith('INGRESO') || h.startsWith('INGR'));
      const stockIdx = block.headers.findIndex((h) => h === 'STOCK');
      const consumptionIdx = block.headers.findIndex(
        (h) => h.startsWith('CONSUMO') || h.startsWith('CON') || h.startsWith('EGRESO') || h.startsWith('EGR'),
      );
      const sasetruIdx = block.headers.findIndex((h) => h === 'SASETRU');
      
      const getVal = (row: ExcelJS.Row, idx: number) => {
        if (idx === -1) return 0;
        return extractNumber(row.getCell(block.startCol + idx).value);
      };


      for (let r = config.dataStartRow; r <= worksheet.rowCount; r++) {
        const row = worksheet.getRow(r);
        const dateValue = row.getCell(1).value;
        if (!dateValue) continue;

        const date = dateValue instanceof Date ? dateValue : new Date(dateValue as any);
        if (isNaN(date.getTime())) continue;

        let income = getVal(row, incomeIdx);
        let consumption = getVal(row, consumptionIdx) + getVal(row, sasetruIdx);
        let stock = getVal(row, stockIdx);

        if (config.toneladas) {
          income *= 1000;
          consumption *= 1000;
          stock *= 1000;
        }

        if (income === 0 && consumption === 0 && stock === 0) continue;

        await this.prisma.stockRecord.upsert({
          where: { materialId_date: { materialId: material.id, date } },
          update: { income, consumption, stock },
          create: { materialId: material.id, date, income, consumption, stock },
        });

        count++;
      }
    }

    return count;
  }

  async getHistory() {
    const logs = await this.prisma.importLog.findMany({
      orderBy: { timeStamp: 'desc' },
      take: 20,
      include: { user: { select: { email: true } } },
    });

    return logs.map((log) => ({
      id: log.id,
      filename: log.filename,
      recordCount: log.recordCount,
      status: log.status,
      timestamp: log.timeStamp,
      user: log.user.email,
    }));
  }  
}