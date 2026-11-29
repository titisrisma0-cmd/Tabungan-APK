import ExcelJS from 'exceljs'
import { formatDateID, todayJakartaISO } from './format'

export interface ExcelColumn {
  header: string
  key: string
  width?: number
  isCurrency?: boolean
}

export async function exportToStyledExcel(params: {
  fileName: string
  sheetName: string
  reportTitle: string
  subtitle?: string
  columns: ExcelColumn[]
  rows: Record<string, string | number | null | undefined>[]
  totalsRow?: Record<string, string | number>
}) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'Tabungan-APK'
  workbook.created = new Date()

  const sheet = workbook.addWorksheet(params.sheetName)
  const colCount = params.columns.length

  // Title Row
  const titleRow = sheet.addRow([params.reportTitle])
  titleRow.font = { name: 'Calibri', size: 15, bold: true, color: { argb: 'FF493642' } }
  sheet.mergeCells(1, 1, 1, colCount)
  titleRow.height = 26

  // Date / Subtitle Row
  const dateLabel = `Tanggal Laporan: ${formatDateID(todayJakartaISO())}${params.subtitle ? ` | ${params.subtitle}` : ''}`
  const subRow = sheet.addRow([dateLabel])
  subRow.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FFA18C98' } }
  sheet.mergeCells(2, 1, 2, colCount)
  subRow.height = 20

  sheet.addRow([]) // spacer row

  // Header Row (Pink Pastel)
  const headerRow = sheet.addRow(params.columns.map((c) => c.header))
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF7C8DC' },
    }
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FF493642' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE88BB5' } },
      bottom: { style: 'thin', color: { argb: 'FFE88BB5' } },
      left: { style: 'thin', color: { argb: 'FFE88BB5' } },
      right: { style: 'thin', color: { argb: 'FFE88BB5' } },
    }
  })

  // Data Rows
  for (const r of params.rows) {
    const values = params.columns.map((c) => r[c.key] ?? '')
    const row = sheet.addRow(values)
    row.height = 20
    row.eachCell((cell, colNum) => {
      const colDef = params.columns[colNum - 1]
      cell.font = { name: 'Calibri', size: 10, color: { argb: 'FF493642' } }
      cell.border = {
        top: { style: 'thin', color: { argb: 'FFF7C8DC' } },
        bottom: { style: 'thin', color: { argb: 'FFF7C8DC' } },
        left: { style: 'thin', color: { argb: 'FFF7C8DC' } },
        right: { style: 'thin', color: { argb: 'FFF7C8DC' } },
      }
      if (colDef?.isCurrency) {
        cell.numFmt = '"Rp"#,##0'
        cell.alignment = { vertical: 'middle', horizontal: 'right' }
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' }
      }
    })
  }

  // Totals Row
  if (params.totalsRow) {
    const totalValues = params.columns.map((c) => params.totalsRow?.[c.key] ?? '')
    const totalRow = sheet.addRow(totalValues)
    totalRow.height = 24
    totalRow.eachCell((cell, colNum) => {
      const colDef = params.columns[colNum - 1]
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFF5F9' },
      }
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF493642' } }
      cell.border = {
        top: { style: 'medium', color: { argb: 'FFE88BB5' } },
        bottom: { style: 'medium', color: { argb: 'FFE88BB5' } },
      }
      if (colDef?.isCurrency) {
        cell.numFmt = '"Rp"#,##0'
        cell.alignment = { vertical: 'middle', horizontal: 'right' }
      }
    })
  }

  // Auto-fit column widths so nothing is truncated
  params.columns.forEach((col, idx) => {
    const column = sheet.getColumn(idx + 1)
    let maxLen = col.header.length + 4
    params.rows.forEach((r) => {
      const valStr = String(r[col.key] ?? '')
      maxLen = Math.max(maxLen, col.isCurrency ? valStr.length + 6 : valStr.length + 3)
    })
    column.width = Math.max(col.width ?? 14, Math.min(maxLen, 42))
  })

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${params.fileName}-${todayJakartaISO()}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
