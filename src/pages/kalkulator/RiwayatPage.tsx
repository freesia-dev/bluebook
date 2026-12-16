import { formatNominal } from '@/lib/uang';
import { formatDesimal } from '@/lib/uang';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLoanSimulations, useDeleteLoanSimulation, useUpdatePipelineStage, type LoanSimulationRow } from '@/hooks/use-loan-calc';
import { fmtRp, fmtNumber, SKEMA_LABELS, SEGMEN_LABELS, SEGMEN_BADGE_CLASS, normalizeSegmen, type LoanSkema } from '@/lib/loan-calc';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { BandingkanSimulasiDialog } from '@/components/kalkulator/BandingkanSimulasiDialog';
import { Search, Trash2, Eye, ArrowLeft, FileSpreadsheet, FileText, Pencil, Image as ImageIcon, Ban, Undo2, Calculator, Columns3, MoreHorizontal } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { Input } from '@/components/ui/input';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import {
  CancelSimulationDialog,
  StageBadge,
  isCancelled,
  stageBeforeCancel,
} from '@/components/kalkulator/CancelSimulationDialog';
import { SimulasiCard, type SimulasiCardData } from '@/components/kalkulator/SimulasiCard';
import { SimulasiPreviewDialog } from '@/components/kalkulator/SimulasiPreviewDialog';
import { downloadBlob, canvasToJpegBlob } from '@/lib/download';
import { catatKejadian } from '@/lib/wrapped-events';

import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import html2canvas from 'html2canvas';
import logoBpd from '@/assets/logo-bankaltimtara.png';

const toNumber = (value: unknown, fallback = 0) => {
  const n = Number(value ?? fallback);
  return Number.isFinite(n) ? n : fallback;
};

const getCerdas = (s: LoanSimulationRow) => (s.hasil_ringkasan as any)?.cerdas ?? null;

const getPromoNama = (s: LoanSimulationRow) => {
  const r: any = s.hasil_ringkasan || {};
  return getCerdas(s)?.programNama || r.promoNama || 'Promo';
};

const getCerdasLabel = (s: LoanSimulationRow) => {
  const cerdas = getCerdas(s);
  if (cerdas?.skemaLabel) return cerdas.skemaLabel;
  if (!s.cerdas_skema) return null;
  return String(s.cerdas_skema).replace(/_/g, ' ').toUpperCase();
};

const getInsuranceBreakdown = (s: LoanSimulationRow) => {
  const r: any = s.hasil_ringkasan || {};
  const cerdas = getCerdas(s);
  const premiKredit = toNumber(s.premi_kredit);
  const totalAsuransi = toNumber(r.asuransi, toNumber(s.asuransi_nominal, toNumber(s.asuransi_jiwa_beban) + premiKredit));
  const asuransiJiwaBeban = toNumber(s.asuransi_jiwa_beban, Math.max(totalAsuransi - premiKredit, 0));
  const subsidiBank = cerdas && cerdas.skema !== 'top_up'
    ? toNumber(cerdas.subsidiBank, toNumber(s.cerdas_subsidi_bank))
    : 0;
  const premiJiwaAktual = toNumber(cerdas?.premiAsuransiAktual, asuransiJiwaBeban + subsidiBank);

  return { premiJiwaAktual, subsidiBank, asuransiJiwaBeban, premiKredit, totalAsuransi };
};

const getBiayaList = (s: LoanSimulationRow): { label: string; nominal: number }[] => {
  const r: any = s.hasil_ringkasan || {};
  const fromResult: any[] = Array.isArray(r.biaya) ? r.biaya : [];
  const fromRow: any[] = Array.isArray((s as any).biaya_items) ? (s as any).biaya_items : [];
  const legacy = [
    { label: 'Biaya Notaris', nominal: toNumber(s.biaya_notaris) },
    { label: 'Biaya Perikatan', nominal: toNumber(s.biaya_perikatan) },
  ];
  const src = fromResult.length ? fromResult : fromRow.length ? fromRow : legacy;
  return src
    .map((b) => ({ label: String(b?.label || 'Biaya'), nominal: toNumber(b?.nominal) }))
    .filter((b) => b.nominal > 0);
};

const getPelunasanBreakdown = (s: LoanSimulationRow) => {
  const outPokok = toNumber(s.outstanding_pokok);
  const outBunga = toNumber(s.outstanding_bunga);
  return { outPokok, outBunga, totalPelunasan: outPokok + outBunga };
};

/** Ubah baris riwayat menjadi data kartu simulasi (sama persis dengan hasil JPG kalkulator). */
const rowToCardData = (s: LoanSimulationRow): SimulasiCardData => {
  const r: any = s.hasil_ringkasan || {};
  const ins = getInsuranceBreakdown(s);
  const pel = getPelunasanBreakdown(s);
  const gajiPokok = toNumber(s.gaji_pokok, toNumber(s.gaji));
  const ttp = toNumber(s.ttp);
  const dsrPct = Number.isFinite(Number(r.dsrPct)) ? Number(r.dsrPct) : null;

  return {
    namaDebitur: s.nama_debitur || '—',
    produk: s.product_nama || 'Produk Kredit',
    skema: s.skema,
    segmen: s.segmen ?? 'konsumtif',
    plafon: toNumber(s.plafon),
    tenorBulan: toNumber(s.tenor_bulan),
    bungaPa: s.bunga_pa,
    promoNama: getCerdas(s)?.namaProgram ?? null,
    promoLabel: getCerdasLabel(s),
    gajiPokok,
    ttp,
    dsrPct,
    angsuranPertama: toNumber(r.angsuranPertama),
    angsuranTerakhir: s.skema !== 'anuitas' ? toNumber(r.angsuranTerakhir) : undefined,
    totalAngsuran: toNumber(r.totalAngsuran),
    totalBunga: toNumber(r.totalBunga),
    asuransiJiwa: ins.asuransiJiwaBeban,
    asuransiJiwaProvider: s.asuransi_provider === 'alamin' ? 'Al-Amin' : 'Pialang Asuransi',
    premiJiwaAktual: ins.premiJiwaAktual,
    subsidiJiwa: ins.subsidiBank,
    asuransiKredit: ins.premiKredit,
    provisi: toNumber(r.provisi),
    biaya: getBiayaList(s),
    blokir: toNumber(r.blokir, toNumber(s.blokir_angsuran)),
    totalPotongan: toNumber(r.total),
    pelunasan:
      s.ada_pelunasan && pel.totalPelunasan > 0
        ? { pokok: pel.outPokok, bunga: pel.outBunga, total: pel.totalPelunasan }
        : null,
    danaDiterima: toNumber(r.danaDiterima),
    namaAo: s.nama_ao,
    tanggal: new Date(s.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' }),
  };
};

const exportRowToExcel = async (s: LoanSimulationRow) => {
  const r = s.hasil_ringkasan || ({} as any);
  const cerdasLabel = getCerdasLabel(s);
  const cerdas = getCerdas(s);
  const ins = getInsuranceBreakdown(s);
  const pelunasan = getPelunasanBreakdown(s);
  const ringkasan: any[][] = [
    ['SIMULASI ANGSURAN KREDIT'],
    ['Dicetak', new Date().toLocaleString('id-ID')],
    [],
    ['— DATA DEBITUR —'],
    ['Nama Debitur', s.nama_debitur],
    ['Nomor KTP', s.nomor_ktp || '-'],
    ['Jenis Kelamin', s.jenis_kelamin === 'L' ? 'Laki-laki' : s.jenis_kelamin === 'P' ? 'Perempuan' : '-'],
    ['Tanggal Lahir', s.tanggal_lahir || '-'],
    ['Pekerjaan', s.pekerjaan || '-'],
    ['Instansi', s.instansi || '-'],
    ['Pilihan Karir', s.pilihan_karir || '-'],
    [],
    ['— PARAMETER PINJAMAN —'],
    ['Produk', s.product_nama || '-'],
    ['Skema', SKEMA_LABELS[s.skema as LoanSkema] ?? s.skema],
    ['Segmen', SEGMEN_LABELS[normalizeSegmen(s.segmen)]],
    ['Plafon', s.plafon],
    ['Tenor (bulan)', s.tenor_bulan],
    ['Tanggal Akad', s.tanggal_akad || '-'],
    ['Bunga p.a.', `${formatDesimal(Number(s.bunga_pa) || 0, 2)}%`],
    ['Program Promo', cerdasLabel ? `${getPromoNama(s)} — ${cerdasLabel}` : '-'],
    ['Gaji Pokok', s.gaji_pokok ?? s.gaji ?? 0],
    ['TTP / Pendapatan Lainnya', s.ttp ?? 0],
    ['Total Penghasilan', s.gaji],
    ['Provisi', `${formatDesimal(Number(s.provisi_pct) || 0, 2)}%`],
    ['Sumber Asuransi Jiwa', s.asuransi_provider === 'alamin' ? "Al-Amin (AT TA'MIN UM)" : 'Pialang Asuransi'],
    ['Asuransi Jiwa — Premi Aktual', ins.premiJiwaAktual],
    [`Asuransi Jiwa — Subsidi Bank${cerdasLabel ? ` (${getPromoNama(s)})` : ''}`, ins.subsidiBank],
    ['Asuransi Jiwa — Beban Debitur', ins.asuransiJiwaBeban],
    ['Asuransi Kredit — Pialang', ins.premiKredit],
    ['Total Asuransi Masuk Potongan', ins.totalAsuransi],
    ...getBiayaList(s).map((b) => [b.label, b.nominal] as [string, number]),
    ['Blokir Angsuran', s.blokir_angsuran],
    ['Nama AO', s.nama_ao || '-'],
    [],
    ['— RINGKASAN HASIL —'],
    ['Angsuran Pertama', r.angsuranPertama ?? 0],
    ['Angsuran Terakhir', r.angsuranTerakhir ?? 0],
    ['Total Angsuran', r.totalAngsuran ?? 0],
    ['Total Bunga', r.totalBunga ?? 0],
    ['Provisi', r.provisi ?? 0],
    ...getBiayaList(s).map((b) => [b.label, b.nominal] as [string, number]),
    ['Blokir Angsuran', r.blokir ?? 0],
    ['Total Potongan di Muka', r.total ?? 0],
    ['Dana Diterima', r.danaDiterima ?? 0],
  ];
  if (s.ada_pelunasan && pelunasan.totalPelunasan > 0) {
    ringkasan.push(
      [],
      ['— TOP UP / PELUNASAN —'],
      ['Outstanding Pokok', pelunasan.outPokok],
      ['Outstanding Bunga', pelunasan.outBunga],
      ['Total Pelunasan', pelunasan.totalPelunasan],
    );
  }
  if (cerdas) {
    ringkasan.push(
      [],
      [`— PROGRAM PROMO: ${getPromoNama(s)} —`],
      ['Skema', cerdasLabel || '-'],
      ['Cap Subsidi', toNumber(cerdas.capSubsidi, toNumber(s.cerdas_cap_subsidi))],
      ['Subsidi Bank', ins.subsidiBank],
      ['Beban Debitur', toNumber(cerdas.selisihDebitur, toNumber(s.cerdas_selisih_debitur))],
    );
  }
  const { unduhExcel, ringkasanDariAoa, KOLOM_ANGSURAN } = await import('@/lib/ekspor/excel');
  await unduhExcel({
    nama: 'Simulasi',
    akhiran: s.nama_debitur,
    ringkasan: { judul: `Simulasi Angsuran Kredit — ${s.nama_debitur}`, keterangan: ['Dokumen simulasi — bukan perjanjian kredit. Nilai dapat berubah sewaktu-waktu.'], baris: ringkasanDariAoa(ringkasan.slice(2)) },
    sheet: s.tabel_angsuran?.length ? [{ nama: 'Tabel Angsuran', judul: `Tabel angsuran — ${s.nama_debitur}`, kolom: KOLOM_ANGSURAN, baris: s.tabel_angsuran as unknown as Record<string, unknown>[] }] : [],
  });
  catatKejadian('export', { format: 'excel' });
};

const exportRowToPDF = async (s: LoanSimulationRow) => {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const M = 14;
  const BRAND_BLUE: [number, number, number] = [0, 63, 127];
  const BRAND_ORANGE: [number, number, number] = [245, 130, 32];
  const ZEBRA: [number, number, number] = [241, 245, 249];
  const TEXT_DARK: [number, number, number] = [30, 41, 59];

  // logo
  try {
    const logoData = await fetch(logoBpd)
      .then((r) => r.blob())
      .then((b) => new Promise<string>((res) => {
        const r = new FileReader();
        r.onload = () => res(r.result as string);
        r.readAsDataURL(b);
      }));
    const props = (doc as any).getImageProperties(logoData);
    const logoH = 14;
    const logoW = (props.width / props.height) * logoH;
    doc.addImage(logoData, 'PNG', M, M + 2, logoW, logoH);
  } catch {}

  const kopX = M + 34;
  doc.setTextColor(...BRAND_BLUE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('PT. BPD Kalimantan Timur & Kalimantan Utara', kopX, M + 5);
  doc.setFontSize(10.5);
  doc.text('Kantor Cabang Pembantu Telihan', kopX, M + 10);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Jl. Letjend S. Parman No. 14-15, Bontang 75383  ·  Telp. 0548-26567', kopX, M + 14.5);
  doc.text('kcp.telihan@bankaltimtara.co.id  ·  bankaltimtara.co.id', kopX, M + 18);

  doc.setFillColor(...BRAND_BLUE);
  doc.rect(M, M + 21, pageW - 2 * M, 1.2, 'F');
  doc.setFillColor(...BRAND_ORANGE);
  doc.rect(M, M + 22.4, pageW - 2 * M, 0.5, 'F');

  let y = M + 30;
  doc.setTextColor(...BRAND_BLUE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('SIMULASI ANGSURAN KREDIT', pageW / 2, y, { align: 'center' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`Disimpan: ${new Date(s.created_at).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })}`, pageW / 2, y, { align: 'center' });

  const r = s.hasil_ringkasan || ({} as any);
  const cerdasLabel = getCerdasLabel(s);
  const cerdas = getCerdas(s);
  const ins = getInsuranceBreakdown(s);
  const pelunasan = getPelunasanBreakdown(s);

  y += 4;
  autoTable(doc, {
    startY: y,
    theme: 'plain',
    styles: { fontSize: 8.5, cellPadding: 1.2, textColor: TEXT_DARK },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 32 },
      1: { cellWidth: 3 },
      2: { cellWidth: 50 },
      3: { fontStyle: 'bold', cellWidth: 32 },
      4: { cellWidth: 3 },
      5: { cellWidth: 50 },
    },
    head: [[
      { content: 'DATA DEBITUR', colSpan: 3, styles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold', fontSize: 9 } },
      { content: 'PARAMETER PINJAMAN', colSpan: 3, styles: { fillColor: BRAND_BLUE, textColor: 255, fontStyle: 'bold', fontSize: 9 } },
    ]],
    body: [
      ['Nama', ':', s.nama_debitur, 'Produk', ':', s.product_nama || '-'],
      ['Nomor KTP', ':', s.nomor_ktp || '-', 'Skema', ':', SKEMA_LABELS[s.skema as LoanSkema] ?? s.skema],
      ['Jenis Kelamin', ':', s.jenis_kelamin === 'L' ? 'Laki-laki' : s.jenis_kelamin === 'P' ? 'Perempuan' : '-', 'Plafon', ':', fmtRp(s.plafon)],
      ['Tgl Lahir', ':', s.tanggal_lahir ? new Date(s.tanggal_lahir).toLocaleDateString('id-ID') : '-', 'Tenor', ':', `${s.tenor_bulan} bulan`],
      ['Pekerjaan', ':', s.pekerjaan || '-', 'Tanggal Akad', ':', s.tanggal_akad ? new Date(s.tanggal_akad).toLocaleDateString('id-ID') : '-'],
      ['Instansi', ':', s.instansi || '-', 'Bunga p.a.', ':', `${formatDesimal(Number(s.bunga_pa) || 0, 2)}%${cerdasLabel ? ` (${getPromoNama(s)})` : ''}`],
      ['Pilihan Karir', ':', s.pilihan_karir || '-', 'Gaji Pokok', ':', fmtRp(s.gaji_pokok ?? s.gaji ?? 0)],
      ['AO', ':', s.nama_ao || '-', 'TTP / Lainnya', ':', fmtRp(s.ttp ?? 0)],
      ['Promo', ':', cerdasLabel ? `${getPromoNama(s)} — ${cerdasLabel}` : '-', 'Total Penghasilan', ':', fmtRp(s.gaji)],
      ['', '', '', 'Provisi', ':', `${formatDesimal(Number(s.provisi_pct) || 0, 2)}%`],
    ],
    margin: { left: M, right: M },
  });

  let yy = (doc as any).lastAutoTable.finalY + 4;
  const summaryRows: any[] = [
    ['Angsuran Pertama', formatNominal(r.angsuranPertama ?? 0)],
    ['Angsuran Terakhir', formatNominal(r.angsuranTerakhir ?? 0)],
    ['Total Angsuran', formatNominal(r.totalAngsuran ?? 0)],
    ['Total Bunga', formatNominal(r.totalBunga ?? 0)],
    [`Asuransi Jiwa (${s.asuransi_provider === 'alamin' ? 'Al-Amin' : 'Pialang'})`, formatNominal(ins.asuransiJiwaBeban)],
  ];
  if (cerdas && cerdas.skema !== 'top_up') {
    summaryRows.push(
      ['Premi Jiwa Aktual', formatNominal(ins.premiJiwaAktual)],
      [`Subsidi Bank (${getPromoNama(s)})`, `(${formatNominal(ins.subsidiBank)})`],
    );
  }
  summaryRows.push(
    ['Asuransi Kredit (Pialang)', formatNominal(ins.premiKredit)],
    ['Total Asuransi Masuk Potongan', formatNominal(ins.totalAsuransi)],
    ['Provisi', formatNominal(r.provisi ?? 0)],
    ...getBiayaList(s).map((b) => [b.label, formatNominal(b.nominal)]),
    ['Blokir Angsuran', formatNominal(r.blokir ?? 0)],
    ['Total Potongan di Muka', formatNominal(r.total ?? 0)],
  );
  if (s.ada_pelunasan && pelunasan.totalPelunasan > 0) {
    summaryRows.push(
      ['Outstanding Pokok', formatNominal(pelunasan.outPokok)],
      ['Outstanding Bunga', formatNominal(pelunasan.outBunga)],
      ['Total Pelunasan', formatNominal(pelunasan.totalPelunasan)],
    );
  }
  summaryRows.push([
    { content: 'DANA DITERIMA DEBITUR', styles: { fontStyle: 'bold', fillColor: BRAND_ORANGE, textColor: 255 } },
    { content: formatNominal(r.danaDiterima ?? 0), styles: { fontStyle: 'bold', fillColor: BRAND_ORANGE, textColor: 255, halign: 'right' } },
  ]);
  autoTable(doc, {
    startY: yy,
    head: [['Ringkasan', 'Nilai (Rp)']],
    body: summaryRows,
    styles: { fontSize: 8.5, cellPadding: 2, textColor: TEXT_DARK },
    headStyles: { fillColor: BRAND_BLUE, textColor: 255 },
    columnStyles: { 0: { cellWidth: 'auto' }, 1: { cellWidth: 50, halign: 'right' } },
    margin: { left: M, right: M },
  });

  if (s.tabel_angsuran && s.tabel_angsuran.length) {
    yy = (doc as any).lastAutoTable.finalY + 4;
    autoTable(doc, {
      startY: yy,
      head: [['No', 'Tanggal', 'Pokok', 'Bunga', 'Angsuran', 'Saldo Pokok']],
      body: s.tabel_angsuran.map((row) => [
        row.bulan,
        new Date(row.tanggal).toLocaleDateString('id-ID'),
        formatNominal(row.pokok),
        formatNominal(row.bunga),
        formatNominal(row.angsuran),
        formatNominal(row.saldo),
      ]),
      styles: { fontSize: 7.5, cellPadding: 1.5, textColor: TEXT_DARK },
      headStyles: { fillColor: BRAND_BLUE, textColor: 255 },
      alternateRowStyles: { fillColor: ZEBRA },
      columnStyles: {
        0: { cellWidth: 12, halign: 'center' },
        1: { cellWidth: 28 },
        2: { halign: 'right' },
        3: { halign: 'right' },
        4: { halign: 'right', fontStyle: 'bold' },
        5: { halign: 'right' },
      },
      margin: { left: M, right: M },
    });
  }

  doc.save((await import('@/lib/ekspor/excel')).namaBerkas('Simulasi', s.nama_debitur, 'pdf'));
  catatKejadian('export', { format: 'pdf' });
};

interface AksiProps {
  s: LoanSimulationRow;
  canEdit: boolean;
  onLihat: (s: LoanSimulationRow) => void;
  onHitungBaru: (s: LoanSimulationRow) => void;
  onEdit: (s: LoanSimulationRow) => void;
  onBatal: (s: LoanSimulationRow) => void;
  onUndo: (s: LoanSimulationRow) => void;
  onJpg: (s: LoanSimulationRow) => void;
  onExcel: (s: LoanSimulationRow) => void;
  onPdf: (s: LoanSimulationRow) => void;
  onHapus: (s: LoanSimulationRow) => void;
}

/**
 * Aksi per baris yang ringkas — sama polanya dengan tabel-tabel lain di
 * Bluebook: dua tombol yang paling sering dipakai langsung terlihat (Lihat &
 * Hitung baru), sisanya masuk menu "⋯", dan Hapus selalu paling bawah berwarna
 * merah supaya tidak kepencet saat buru-buru.
 */
const AksiSimulasi: React.FC<AksiProps> = ({
  s, canEdit, onLihat, onHitungBaru, onEdit, onBatal, onUndo, onJpg, onExcel, onPdf, onHapus,
}) => (
  <div className="flex items-center justify-end gap-0.5">
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary"
          onClick={() => onLihat(s)}
          aria-label="Lihat detail"
        >
          <Eye className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>Lihat detail</TooltipContent>
    </Tooltip>

    {canEdit && (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            size="icon"
            variant="ghost"
            className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-primary/10 hover:text-primary"
            onClick={() => onHitungBaru(s)}
            aria-label="Hitung baru dari data ini"
          >
            <Calculator className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Hitung baru dari data ini</TooltipContent>
      </Tooltip>
    )}

    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 rounded-lg text-muted-foreground hover:bg-muted"
          aria-label="Aksi lain"
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {canEdit && (
          <DropdownMenuItem onClick={() => onEdit(s)}>
            <Pencil className="mr-2 h-4 w-4" /> Edit simulasi
          </DropdownMenuItem>
        )}
        {canEdit &&
          (isCancelled(s) ? (
            <DropdownMenuItem onClick={() => onUndo(s)}>
              <Undo2 className="mr-2 h-4 w-4" /> Batalkan pembatalan
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => onBatal(s)}>
              <Ban className="mr-2 h-4 w-4" /> Batalkan simulasi
            </DropdownMenuItem>
          ))}
        {canEdit && <DropdownMenuSeparator />}
        <DropdownMenuLabel className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          Unduh
        </DropdownMenuLabel>
        <DropdownMenuItem onClick={() => onJpg(s)}>
          <ImageIcon className="mr-2 h-4 w-4" /> Gambar (JPG)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onExcel(s)}>
          <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => onPdf(s)}>
          <FileText className="mr-2 h-4 w-4" /> PDF
        </DropdownMenuItem>
        {canEdit && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:bg-destructive/10 focus:text-destructive"
              onClick={() => onHapus(s)}
            >
              <Trash2 className="mr-2 h-4 w-4" /> Hapus
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>
);

const RiwayatPage: React.FC = () => {
  const { data = [], isLoading } = useLoanSimulations();
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  // Realtime: simulasi baru / hasil edit langsung tampil (dan naik ke atas)
  useEffect(() => {
    const ch = supabase
      .channel('loan-simulation-riwayat')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'loan_simulation' }, () => {
        qc.invalidateQueries({ queryKey: ['loan-simulations'] });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [qc]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = [...data].sort(
      (a, b) =>
        new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime(),
    );
    if (!q) return sorted;
    return sorted.filter((s) =>
      [
        s.nama_debitur,
        s.nomor_ktp,
        s.product_nama,
        s.instansi,
        s.pekerjaan,
        s.nama_ao,
        s.created_by_nama,
        s.pipeline_status,
        String(s.plafon),
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q)),
    );
  }, [data, search]);
  const del = useDeleteLoanSimulation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { canEdit, userName } = useAuth();
  const move = useUpdatePipelineStage();
  const [detail, setDetail] = useState<LoanSimulationRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LoanSimulationRow | null>(null);
  const [jpgTarget, setJpgTarget] = useState<LoanSimulationRow | null>(null);
  // Simulasi yang dicentang untuk dibandingkan (maksimal 3 supaya tetap terbaca)
  const [pilihan, setPilihan] = useState<string[]>([]);
  const [bandingkanOn, setBandingkanOn] = useState(false);
  const MAKS_BANDING = 3;

  const togglePilih = (id: string) =>
    setPilihan((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAKS_BANDING) {
        toast({ title: `Maksimal ${MAKS_BANDING} simulasi sekaligus`, description: 'Lepas centang salah satu dulu.' });
        return prev;
      }
      return [...prev, id];
    });

  const rowsDibandingkan = useMemo(
    () => pilihan.map((id) => data.find((s) => s.id === id)).filter(Boolean) as LoanSimulationRow[],
    [pilihan, data],
  );
  const jpgRef = useRef<HTMLDivElement>(null);
  const detailCardData = useMemo(() => (detail ? rowToCardData(detail) : null), [detail]);

  const handleCancel = (reason: string) => {
    if (!cancelTarget) return;
    move.mutate({ id: cancelTarget.id, stage: 'batal', note: reason, by: userName });
    toast({ title: 'Simulasi dibatalkan', description: `${cancelTarget.nama_debitur} — ${reason}` });
    setCancelTarget(null);
  };

  const handleUndoCancel = (s: LoanSimulationRow) => {
    const back = stageBeforeCancel(s);
    move.mutate({ id: s.id, stage: back, note: null, by: userName });
    toast({ title: 'Pembatalan dibatalkan', description: `${s.nama_debitur} dikembalikan ke tahap sebelumnya.` });
  };


  /**
   * Pakai ulang data debitur untuk hitungan baru — sering kepakai saat PNS yang
   * sama datang lagi minta dihitung produk lain. Simulasi lama tidak disentuh.
   */
  const handleHitungBaru = (s: LoanSimulationRow) => {
    setDetail(null);
    navigate(`/kalkulator?dari=${s.id}`);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Hapus simulasi ini?')) return;
    try {
      await del.mutateAsync(id);
      toast({ title: 'Simulasi dihapus' });
    } catch (e: any) {
      toast({ title: 'Gagal hapus', description: e.message, variant: 'destructive' });
    }
  };

  const handleExportJpg = async (s: LoanSimulationRow) => {
    setJpgTarget(s);
    // tunggu render
    await new Promise((r) => setTimeout(r, 100));
    if (!jpgRef.current) { setJpgTarget(null); return; }
    try {
      const canvas = await html2canvas(jpgRef.current, {
        scale: 4, backgroundColor: '#ffffff', useCORS: true, imageTimeout: 0, logging: false,
      });
      const blob = await canvasToJpegBlob(canvas);
      // lewat downloadBlob supaya tetap ter-download di mode PWA (installed app)
      downloadBlob(blob, `Bluebook_Simulasi_${s.nama_debitur.replace(/[^\w-]+/g, '-')}_${new Date().toISOString().slice(0, 10)}.jpg`);
      catatKejadian('export', { format: 'jpg' });
      toast({ title: 'Gambar simulasi diunduh' });
    } catch (e: any) {
      toast({ title: 'Gagal membuat gambar', description: e.message, variant: 'destructive' });
    } finally {
      setJpgTarget(null);
    }
  };


  return (
    <MainLayout>
      <PageHeader
        title="Riwayat Simulasi Kredit"
        description={`${rows.length} dari ${data.length} simulasi tersimpan`}
        actions={
          <Button variant="outline" onClick={() => navigate('/kalkulator')}>
            <ArrowLeft className="w-4 h-4 mr-2" /> Kembali ke Kalkulator
          </Button>
        }
      />
      <Card>
        <CardContent className="pt-6">
          <div className="relative mb-4 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama debitur, KTP, produk, AO, status..."
              className="pl-9"
            />
          </div>
          {/* Kartu — tampilan HP/PWA */}
          <div className="space-y-3 md:hidden">
            {isLoading && <p className="py-8 text-center text-muted-foreground">Memuat...</p>}
            {!isLoading && rows.length === 0 && (
              <p className="py-8 text-center text-muted-foreground">
                {search ? 'Tidak ada simulasi yang cocok dengan pencarian' : 'Belum ada simulasi tersimpan'}
              </p>
            )}
            {rows.map((s) => (
              <div
                key={s.id}
                className={`rounded-xl border bg-card p-4 shadow-sm ${isCancelled(s) ? 'opacity-70' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    className="mt-1"
                    checked={pilihan.includes(s.id)}
                    onCheckedChange={() => togglePilih(s.id)}
                    aria-label={`Pilih ${s.nama_debitur} untuk dibandingkan`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className={`font-semibold leading-snug ${isCancelled(s) ? 'line-through' : ''}`}>
                      {s.nama_debitur}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleDateString('id-ID')} · {s.created_by_nama || '-'}
                    </p>
                  </div>
                  <AksiSimulasi
                    s={s}
                    canEdit={canEdit}
                    onLihat={setDetail}
                    onHitungBaru={handleHitungBaru}
                    onEdit={(row) => navigate(`/kalkulator?edit=${row.id}`)}
                    onBatal={setCancelTarget}
                    onUndo={handleUndoCancel}
                    onJpg={handleExportJpg}
                    onExcel={exportRowToExcel}
                    onPdf={exportRowToPDF}
                    onHapus={(row) => handleDelete(row.id)}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Badge variant="outline" className={`text-xs ${SEGMEN_BADGE_CLASS[normalizeSegmen(s.segmen)]}`}>
                    {SEGMEN_LABELS[normalizeSegmen(s.segmen)]}
                  </Badge>
                  <StageBadge status={s.pipeline_status} note={s.pipeline_note} />
                </div>
                <p className="mt-2 text-sm">{s.product_nama || '-'}</p>
                <p className="text-xs text-muted-foreground">{SKEMA_LABELS[s.skema as LoanSkema] ?? s.skema}</p>

                <dl className="mt-3 space-y-1.5 border-t pt-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-muted-foreground">Plafon</dt>
                    <dd className="text-sm font-medium tabular-nums">{fmtRp(s.plafon)}</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-muted-foreground">Tenor</dt>
                    <dd className="text-sm tabular-nums">{s.tenor_bulan} bln</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-3">
                    <dt className="text-xs text-muted-foreground">Angsuran</dt>
                    <dd className="text-sm font-semibold tabular-nums">
                      {fmtRp(s.hasil_ringkasan?.angsuranPertama ?? 0)}
                    </dd>
                  </div>
                </dl>

                {isCancelled(s) && s.pipeline_note && (
                  <p className="mt-2 text-xs text-muted-foreground">Alasan batal: {s.pipeline_note}</p>
                )}
              </div>
            ))}
          </div>

          {/* Tabel — tampilan layar lebar */}
          <Table className="hidden md:table">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10" aria-label="Pilih untuk dibandingkan" />
                <TableHead>Tanggal</TableHead>
                <TableHead>Nama Debitur</TableHead>
                <TableHead>Produk</TableHead>
                <TableHead className="text-right">Plafon</TableHead>
                <TableHead>Tenor</TableHead>
                <TableHead className="text-right">Angsuran</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                    Memuat...
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} className="text-center text-muted-foreground py-8">
                    {search ? 'Tidak ada simulasi yang cocok dengan pencarian' : 'Belum ada simulasi tersimpan'}
                  </TableCell>
                </TableRow>
              )}
              {rows.map((s) => (
                <TableRow key={s.id} className={isCancelled(s) ? 'opacity-70' : ''}>
                  <TableCell className="w-10">
                    <Checkbox
                      checked={pilihan.includes(s.id)}
                      onCheckedChange={() => togglePilih(s.id)}
                      aria-label={`Pilih ${s.nama_debitur} untuk dibandingkan`}
                    />
                  </TableCell>
                  <TableCell>{new Date(s.created_at).toLocaleDateString('id-ID')}</TableCell>
                  <TableCell>
                    <span className={`block font-medium ${isCancelled(s) ? 'line-through' : ''}`}>{s.nama_debitur}</span>
                    {s.created_by_nama && (
                      <span className="block text-xs text-muted-foreground">oleh {s.created_by_nama}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className={`text-xs ${SEGMEN_BADGE_CLASS[normalizeSegmen(s.segmen)]}`}>
                        {SEGMEN_LABELS[normalizeSegmen(s.segmen)]}
                      </Badge>
                      <span>{s.product_nama || '-'}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{SKEMA_LABELS[s.skema as LoanSkema] ?? s.skema}</span>
                  </TableCell>
                  <TableCell className="text-right">{fmtRp(s.plafon)}</TableCell>
                  <TableCell>{s.tenor_bulan} bln</TableCell>
                  <TableCell className="text-right">
                    {fmtRp(s.hasil_ringkasan?.angsuranPertama ?? 0)}
                  </TableCell>
                  <TableCell>
                    <StageBadge status={s.pipeline_status} note={s.pipeline_note} />
                    {isCancelled(s) && s.pipeline_note && (
                      <p className="text-xs text-muted-foreground mt-0.5 max-w-[160px] truncate" title={s.pipeline_note}>
                        {s.pipeline_note}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <AksiSimulasi
                      s={s}
                      canEdit={canEdit}
                      onLihat={setDetail}
                      onHitungBaru={handleHitungBaru}
                      onEdit={(row) => navigate(`/kalkulator?edit=${row.id}`)}
                      onBatal={setCancelTarget}
                      onUndo={handleUndoCancel}
                      onJpg={handleExportJpg}
                      onExcel={exportRowToExcel}
                      onPdf={exportRowToPDF}
                      onHapus={(row) => handleDelete(row.id)}
                    />
                  </TableCell>
                </TableRow>

              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Bilah pembanding — menempel di bawah layar begitu ada yang dicentang */}
      {pilihan.length > 0 && (
        <div className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center gap-3 rounded-xl border bg-card/95 p-3 shadow-lg backdrop-blur">
          <span className="text-sm">
            <span className="font-semibold">{pilihan.length}</span> simulasi dipilih
            {pilihan.length < 2 && <span className="text-muted-foreground"> — pilih 1 lagi untuk membandingkan</span>}
          </span>
          <div className="flex-1" />
          <Button variant="ghost" size="sm" onClick={() => setPilihan([])}>
            Bersihkan
          </Button>
          <Button size="sm" disabled={pilihan.length < 2} onClick={() => setBandingkanOn(true)}>
            <Columns3 className="mr-2 h-4 w-4" /> Bandingkan
          </Button>
        </div>
      )}

      <BandingkanSimulasiDialog
        rows={bandingkanOn ? rowsDibandingkan : []}
        onOpenChange={(o) => !o && setBandingkanOn(false)}
      />

      <CancelSimulationDialog
        row={cancelTarget}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        onConfirm={handleCancel}
      />



      <SimulasiPreviewDialog
        row={detail}
        cardData={detailCardData}
        onOpenChange={(o) => !o && setDetail(null)}
        onExportJpg={handleExportJpg}
        onExportExcel={exportRowToExcel}
        onExportPdf={exportRowToPDF}
        onHitungBaru={canEdit ? handleHitungBaru : undefined}
      />

      {/* Off-screen JPG card — memakai tema yang sama dengan pratinjau */}
      <div style={{ position: 'fixed', left: '-10000px', top: 0, pointerEvents: 'none' }}>
        {jpgTarget && <SimulasiCard ref={jpgRef} data={rowToCardData(jpgTarget)} />}
      </div>
    </MainLayout>
  );
};

export default RiwayatPage;

