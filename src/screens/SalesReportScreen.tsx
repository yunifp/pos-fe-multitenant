import React, { useEffect, useState, useMemo } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, TextInput,
    ActivityIndicator, useWindowDimensions, Modal, Platform, FlatList, Alert
} from 'react-native';
import {
    FileSpreadsheet, Filter, Search, Eye, X,
    TrendingUp, ShoppingBag, CreditCard, ChevronRight,
    ArrowRightLeft, ChevronDown, ChevronUp, Calendar as CalendarIcon,
    ChevronLeft as ChevronLeftIcon, Wallet, Tag, Store, Check,
    Clock, AlertTriangle, CheckCircle, XCircle, RefreshCcw,
    Banknote, QrCode, Smartphone, Gift
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
// PENTING: Gunakan xlsx-js-style agar border & warna muncul!
import * as XLSX from 'xlsx-js-style';
import MainLayout from '../components/MainLayout';
import { useSalesStore } from '../stores/salesStore';
import { useBranchStore } from '../stores/branchStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function SalesReportScreen() {
    const { width } = useWindowDimensions();
    const isDesktop = width >= 1024;

    const { reportData, isLoading, filters, setFilter, fetchReport } = useSalesStore();
    const { branches, fetchBranches } = useBranchStore();
    const [user, setUser] = useState<any>(null);
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [isFilterMinimized, setIsFilterMinimized] = useState(true);

    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);
    const [isExporting, setIsExporting] = useState(false);

    // Modal States
    const [showBranchModal, setShowBranchModal] = useState(false);
    const [showTypeModal, setShowTypeModal] = useState(false);
    const [showPaymentModal, setShowPaymentModal] = useState(false);
    const [showStatusModal, setShowStatusModal] = useState(false);
    const [showPaymentStatusModal, setShowPaymentStatusModal] = useState(false);
    const [showItemsPerPageModal, setShowItemsPerPageModal] = useState(false);

    // Date Picker States
    const [showStartPicker, setShowStartPicker] = useState(false);
    const [showEndPicker, setShowEndPicker] = useState(false);

    useEffect(() => {
        const init = async () => {
            const userData = await AsyncStorage.getItem('user');
            if (userData) {
                const parsedUser = JSON.parse(userData);
                setUser(parsedUser);

                if (parsedUser.role === 'OWNER') {
                    fetchBranches();
                    fetchReport();
                } else {
                    fetchReport(parsedUser.branch.id);
                }
            }
        };
        init();
    }, [filters.startDate, filters.endDate, filters.orderType, filters.paymentMethod, filters.branchId, filters.status, filters.paymentStatus]);

    useEffect(() => {
        setCurrentPage(1);
    }, [filters.search, filters.orderType, filters.paymentMethod, filters.branchId, filters.status, filters.paymentStatus, itemsPerPage]);

    const displayedReportData = useMemo(() => {
        if (!reportData?.data) return [];
        let data = reportData.data;
        if (filters.search) {
            const searchTerm = filters.search.toLowerCase();
            data = data.filter((order: any) =>
                order.invoiceNumber.toLowerCase().includes(searchTerm) ||
                (order.customerName && order.customerName.toLowerCase().includes(searchTerm))
            );
        }
        return data;
    }, [reportData, filters.search]);

    const extraStats = useMemo(() => {
        const counts = {
            PENDING: 0, COOKING: 0, READY: 0, COMPLETED: 0, CANCELLED: 0,
            UNPAID: 0, PAID: 0, REFUND_PENDING: 0, REFUNDED: 0
        };

        if (!reportData?.data) return counts;

        type StatusKey = keyof typeof counts;

        reportData.data.forEach((o: any) => {
            const statusKey = o.status as StatusKey;
            const paymentKey = o.paymentStatus as StatusKey;

            if (counts[statusKey] !== undefined) counts[statusKey]++;
            if (counts[paymentKey] !== undefined) counts[paymentKey]++;
        });

        return counts;
    }, [reportData]);

    const getPaymentTotal = (method: string) => {
        const data = reportData?.stats.breakdownMethod?.find((m: any) => m.paymentMethod === method);
        return data?._sum.totalAmount || 0;
    };

    const paginatedData = useMemo(() => {
        const startIndex = (currentPage - 1) * itemsPerPage;
        return displayedReportData.slice(startIndex, startIndex + itemsPerPage);
    }, [displayedReportData, currentPage, itemsPerPage]);

    const totalPages = Math.ceil(displayedReportData.length / itemsPerPage);

    const formatWIB = (dateStr: string) => {
        const date = new Date(dateStr);
        return new Intl.DateTimeFormat('id-ID', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Asia/Jakarta'
        }).format(date) + ' WIB';
    };

    // --- LOGIKA EXPORT EXCEL PROFESIONAL DENGAN STYLE ---
    const handleExport = async () => {
        if (displayedReportData.length === 0) {
            return Alert.alert("Info", "Tidak ada data untuk diekspor.");
        }

        setIsExporting(true);
        try {
            // --- 1. DEFINISI STYLE (BORDER & WARNA) ---
            const borderStyle = {
                top: { style: "thin", color: { rgb: "000000" } },
                bottom: { style: "thin", color: { rgb: "000000" } },
                left: { style: "thin", color: { rgb: "000000" } },
                right: { style: "thin", color: { rgb: "000000" } }
            };

            const headerStyle = {
                font: { bold: true, color: { rgb: "FFFFFF" } },
                fill: { fgColor: { rgb: "4F46E5" } }, // Indigo Background
                border: borderStyle,
                alignment: { horizontal: "center", vertical: "center" }
            };

            const subHeaderStyle = {
                font: { bold: true, color: { rgb: "000000" } },
                fill: { fgColor: { rgb: "E0E7FF" } }, // Light Indigo
                border: borderStyle,
                alignment: { horizontal: "left" }
            };

            const cellStyle = {
                border: borderStyle,
                alignment: { horizontal: "left" }
            };

            const currencyStyle = {
                border: borderStyle,
                numFmt: "#,##0",
                alignment: { horizontal: "right" }
            };

            // --- 2. DATA PREPARATION ---
            const branchName = filters.branchId === 'all'
                ? 'SEMUA CABANG'
                : branches.find((b: any) => b.id === filters.branchId)?.name.toUpperCase() || 'CABANG';

            const formatDateForDisplay = (dateStr: string) => {
                if (!dateStr) return '';
                const [year, month, day] = dateStr.split('-');
                return `${day}/${month}/${year}`;
            };

            const period = filters.startDate && filters.endDate
                ? `${formatDateForDisplay(filters.startDate)} s.d ${formatDateForDisplay(filters.endDate)}`
                : `HARI INI (${new Date().toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' })})`;

            const stats = reportData?.stats || {};
            const netProfit = (stats.totalOmzet || 0) - (stats.totalHpp || 0);

            // --- 3. MENYUSUN ISI SHEET ---
            // Kita gunakan Array of Objects dengan Style manual, 
            // tapi karena XLSX lebih mudah pakai Array of Arrays (AOA), kita buat AOA dulu lalu inject style.

            const wsData: any[][] = [
                // A1 - JUDUL BESAR
                [{ v: "LAPORAN PENJUALAN", s: { font: { bold: true, sz: 16 } } }],
                [{ v: `CABANG: ${branchName}`, s: { font: { bold: true } } }],
                [{ v: `PERIODE: ${period}`, s: { font: { bold: true } } }],
                [{ v: `DICETAK OLEH: ${user?.name || '-'} (${new Date().toLocaleString('id-ID')})`, s: { font: { italic: true } } }],
                [], // Spacer

                // SECTION 1: FINANCIAL HIGHLIGHTS
                [{ v: "RINGKASAN KEUANGAN", s: subHeaderStyle }, { v: "", s: subHeaderStyle }], // Merge A6:B6
                [{ v: "Total Omzet (Kotor)", s: cellStyle }, { v: stats.totalOmzet, s: currencyStyle }],
                [{ v: "Total HPP (Modal)", s: cellStyle }, { v: stats.totalHpp, s: currencyStyle }],
                [{ v: "Laba Bersih", s: cellStyle }, { v: netProfit, s: { ...currencyStyle, font: { bold: true, color: { rgb: "10B981" } } } }],
                [{ v: "Total Transaksi", s: cellStyle }, { v: stats.totalTransactions, s: { ...cellStyle, alignment: { horizontal: "right" } } }],
                [],

                // SECTION 2: PAYMENT METHOD BREAKDOWN
                [{ v: "RINCIAN METODE PEMBAYARAN", s: subHeaderStyle }, { v: "", s: subHeaderStyle }],
            ];

            const paymentMethods = ['CASH', 'QRIS', 'MIDTRANS', 'CARD', 'TRANSFER', 'MARKETPLACE', 'COMPLIMENTARY'];
            paymentMethods.forEach(method => {
                const total = getPaymentTotal(method);
                const label = method === 'COMPLIMENTARY' ? 'GRATIS' : method;
                wsData.push([
                    { v: label, s: cellStyle },
                    { v: total, s: currencyStyle || 0 }
                ]);
            });

            wsData.push([], []); // Spacer Double

            // SECTION 3: TABEL DETAIL TRANSAKSI
            // Header Row
            const tableHeaders = [
                "No. Invoice", "Waktu", "Pelanggan", "Kasir",
                "Tipe", "Metode", "Status Order", "Status Bayar",
                "Total (Rp)", "Jml Item", "Rincian Item"
            ];

            const headerRow = tableHeaders.map(h => ({ v: h, s: headerStyle }));
            wsData.push(headerRow);

            // Data Rows
            displayedReportData.forEach((order: any) => {
                wsData.push([
                    { v: order.invoiceNumber, s: cellStyle },
                    { v: formatWIB(order.createdAt), s: cellStyle },
                    { v: order.customerName || 'Walk-in', s: cellStyle },
                    { v: order.cashier?.fullName || '-', s: cellStyle },
                    { v: order.orderType, s: { ...cellStyle, alignment: { horizontal: "center" } } },
                    { v: order.paymentMethod, s: { ...cellStyle, alignment: { horizontal: "center" } } },
                    { v: order.status, s: { ...cellStyle, font: { color: { rgb: order.status === 'COMPLETED' ? "10B981" : "F59E0B" } } } },
                    { v: order.paymentStatus, s: { ...cellStyle, font: { color: { rgb: order.paymentStatus === 'PAID' ? "10B981" : "EF4444" } } } },
                    { v: order.totalAmount, s: currencyStyle },
                    { v: order.items?.length || 0, s: { ...cellStyle, alignment: { horizontal: "center" } } },
                    { v: order.items?.map((i: any) => `${i.variant?.product?.name} (${i.quantity})`).join(", ") || "", s: { ...cellStyle, alignment: { wrapText: true } } }
                ]);
            });

            // --- 4. GENERATE WORKSHEET ---
            const worksheet = XLSX.utils.aoa_to_sheet([]); // Buat kosong dulu

            // Assign Data with Styles secara manual karena aoa_to_sheet kadang strip style di object
            // (Trick: Kita assign ws['A1'] = { v: ..., s: ... } secara langsung lewat loop data yang kita buat tadi)

            // Setup Range
            const range = { s: { c: 0, r: 0 }, e: { c: 10, r: wsData.length } };
            worksheet['!ref'] = XLSX.utils.encode_range(range);

            // Populate Cells
            wsData.forEach((row, r) => {
                row.forEach((cell, c) => {
                    const cellRef = XLSX.utils.encode_cell({ r, c });
                    worksheet[cellRef] = cell; // Object cell sudah berisi {v, s}
                });
            });

            // --- 5. STYLING TAMBAHAN (MERGE & WIDTH) ---
            worksheet['!merges'] = [
                { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } }, // Judul Utama Merge sepanjang tabel
                { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } },
                { s: { r: 5, c: 0 }, e: { r: 5, c: 1 } }, // Header Ringkasan
                { s: { r: 10 + paymentMethods.length, c: 0 }, e: { r: 10 + paymentMethods.length, c: 1 } } // Header Rekap
            ];

            worksheet['!cols'] = [
                { wch: 22 }, // A: Invoice
                { wch: 25 }, // B: Waktu
                { wch: 20 }, // C: Pelanggan
                { wch: 15 }, // D: Kasir
                { wch: 12 }, // E: Tipe
                { wch: 15 }, // F: Metode
                { wch: 15 }, // G: Status Order
                { wch: 15 }, // H: Status Bayar
                { wch: 18 }, // I: Total (Rp)
                { wch: 8 },  // J: Qty
                { wch: 60 }, // K: Detail Item
            ];

            // --- 6. SIMPAN FILE ---
            const workbook = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan");

            const fileName = `Laporan_Penjualan_${branchName.replace(/ /g, '_')}_${new Date().toISOString().split('T')[0]}.xlsx`;

            if (Platform.OS === 'web') {
                XLSX.writeFile(workbook, fileName);
            } else {
                // Konversi Workbook ke Base64 String
                const wbout = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });

                // Pastikan menggunakan cacheDirectory dari modul legacy
                const fileUri = FileSystem.cacheDirectory + fileName;

                // Tulis file menggunakan API legacy yang menerima parameter encoding eksplisit
                await FileSystem.writeAsStringAsync(fileUri, wbout, {
                    encoding: FileSystem.EncodingType.Base64
                });

                // Berbagi file
                const isSharingAvailable = await Sharing.isAvailableAsync();
                if (isSharingAvailable) {
                    await Sharing.shareAsync(fileUri, {
                        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                        dialogTitle: 'Download Laporan Penjualan',
                    });
                }
            }

        } catch (error) {
            console.error("Export Failed:", error);
            Alert.alert("Gagal", "Gagal membuat laporan Excel.");
        } finally {
            setIsExporting(false);
        }
    };

    const renderDatePicker = (value: string, show: boolean, setShow: (v: boolean) => void, type: 'startDate' | 'endDate') => {
        const dateValue = value ? new Date(value) : new Date();
        if (Platform.OS === 'web') {
            return (
                <input
                    type="date"
                    value={value}
                    onChange={(e) => setFilter(type, e.target.value)}
                    style={{ border: 'none', background: 'transparent', fontSize: 11, fontWeight: 'bold', width: '100%', outline: 'none', color: '#475569' }}
                />
            );
        }
        return (
            <>
                <TouchableOpacity onPress={() => setShow(true)} className="flex-1">
                    <Text className="text-[11px] font-bold text-slate-600 italic">{value || 'Pilih Tanggal'}</Text>
                </TouchableOpacity>
                {show && (
                    <DateTimePicker
                        value={dateValue}
                        mode="date"
                        display="default"
                        onChange={(event, selectedDate) => {
                            setShow(false);
                            if (selectedDate) {
                                const dateString = selectedDate.toISOString().split('T')[0];
                                setFilter(type, dateString);
                            }
                        }}
                    />
                )}
            </>
        );
    };

    const getBranchLabel = () => {
        if (filters.branchId === 'all') return 'SEMUA CABANG (AKUMULASI)';
        const b = branches.find((br: any) => br.id === filters.branchId);
        return b ? b.name.toUpperCase() : 'PILIH CABANG';
    };

    return (
        <MainLayout>
            <ScrollView className="flex-1 bg-slate-50">
                <View className="p-3 md:p-8">
                    <View className="flex-row items-center justify-between mb-6">
                        <View>
                            <Text className="text-xl font-extrabold tracking-tight text-slate-900">Laporan Penjualan</Text>
                            <Text className="text-[11px] font-bold text-slate-500 uppercase tracking-widest mt-0.5">
                                {user?.role === 'OWNER' && filters.branchId === 'all' ? 'Akumulasi Semua Cabang' : 'Performa Cabang'}
                            </Text>
                        </View>

                        <TouchableOpacity
                            onPress={handleExport}
                            disabled={isExporting || isLoading}
                            className={`flex-row items-center px-4 py-2.5 rounded-xl shadow-sm transition-all ${isExporting ? 'bg-slate-400' : 'bg-emerald-600 active:scale-95'}`}
                        >
                            {isExporting ? (
                                <ActivityIndicator size="small" color="white" />
                            ) : (
                                <FileSpreadsheet size={16} color="white" />
                            )}
                            <Text className="ml-2 text-xs font-bold text-white uppercase">{isExporting ? 'Proses Excel...' : 'Ekspor Excel'}</Text>
                        </TouchableOpacity>
                    </View>

                    {/* --- STABLE & COMPACT STATS GRID --- */}
                    <View className="gap-y-8">
                        {/* Section 1: Ringkasan Finansial */}
                        <View>
                            <View className="flex-row items-center mb-4 ml-1">
                                <View className="w-1.5 h-4 bg-indigo-600 rounded-full mr-3" />
                                <Text className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Ringkasan Finansial</Text>
                            </View>
                            <View className="flex-row flex-wrap -mx-2">
                                <View style={{ width: isDesktop ? '33.33%' : '50%' }} className="p-2">
                                    <StatCard title="Total Omzet" value={reportData?.stats.totalOmzet} color="bg-indigo-600" isPrice icon={<TrendingUp size={24} color="white" />} />
                                </View>
                                <View style={{ width: isDesktop ? '33.33%' : '50%' }} className="p-2">
                                    <StatCard title="Laba Bersih" value={(reportData?.stats.totalOmzet || 0) - (reportData?.stats.totalHpp || 0)} color="bg-emerald-600" isPrice icon={<Wallet size={24} color="white" />} />
                                </View>
                                <View style={{ width: isDesktop ? '33.33%' : '100%' }} className="p-2">
                                    <StatCard title="Total Transaksi" value={reportData?.stats.totalTransactions} color="bg-slate-800" icon={<ShoppingBag size={24} color="white" />} />
                                </View>
                            </View>
                        </View>

                        {/* Section 2: Metode Pembayaran */}
                        <View>
                            <View className="flex-row items-center mb-4 ml-1">
                                <View className="w-1.5 h-4 bg-emerald-500 rounded-full mr-3" />
                                <Text className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Metode Pembayaran</Text>
                            </View>
                            <View className="flex-row flex-wrap -mx-2">
                                {[
                                    { l: 'Cash', v: 'CASH', c: 'bg-emerald-600', i: <Banknote size={20} color="white" /> },
                                    { l: 'QRIS (STATIC)', v: 'QRIS', c: 'bg-violet-600', i: <QrCode size={20} color="white" /> },
                                    { l: 'Transfer', v: 'TRANSFER', c: 'bg-blue-500', i: <ArrowRightLeft size={20} color="white" /> },
                                    { l: 'QRIS (MIDTRANS)', v: 'MIDTRANS', c: 'bg-indigo-600', i: <Smartphone size={20} color="white" /> },
                                    { l: 'Card', v: 'CARD', c: 'bg-rose-500', i: <CreditCard size={20} color="white" /> },
                                    { l: 'Gratis', v: 'COMPLIMENTARY', c: 'bg-slate-500', i: <Gift size={20} color="white" /> },
                                ].map((m, idx) => (
                                    <View key={idx} style={{ width: isDesktop ? '25%' : '50%' }} className="p-2">
                                        <StatCard title={m.l} value={getPaymentTotal(m.v)} color={m.c} isPrice icon={m.i} />
                                    </View>
                                ))}
                            </View>
                        </View>
                    </View>

                    {/* --- FILTER & TABLE SECTION --- */}
                    <View className="mb-6 overflow-hidden bg-white border shadow-sm rounded-[24px] border-slate-200">
                        <TouchableOpacity
                            onPress={() => setIsFilterMinimized(!isFilterMinimized)}
                            className="flex-row items-center justify-between px-5 py-4 bg-white active:bg-slate-50"
                        >
                            <View className="flex-row items-center flex-1">
                                <Filter size={18} color="#4F46E5" />
                                <Text className="ml-2 text-sm font-black tracking-tighter uppercase text-slate-700">Filter Laporan</Text>
                            </View>
                            {isFilterMinimized ? <ChevronDown size={20} color="#94A3B8" /> : <ChevronUp size={20} color="#94A3B8" />}
                        </TouchableOpacity>

                        {!isFilterMinimized && (
                            <View className="p-4 border-t md:p-5 border-slate-50 bg-slate-50/30">
                                <View className="flex-row flex-wrap">
                                    {/* PILIH CABANG */}
                                    {user?.role === 'OWNER' && (
                                        <View className="w-full p-1 mb-2 lg:w-1/4">
                                            <FilterBox label="Pilih Cabang">
                                                <Store size={16} color="#94A3B8" />
                                                <TouchableOpacity onPress={() => setShowBranchModal(true)} className="flex-1 ml-2">
                                                    <Text className="text-[11px] font-bold text-slate-700 uppercase">{getBranchLabel()}</Text>
                                                </TouchableOpacity>
                                                <ChevronDown size={14} color="#94A3B8" />
                                            </FilterBox>
                                        </View>
                                    )}

                                    {/* SEARCH */}
                                    <View className={user?.role === 'OWNER' ? "w-full lg:w-1/4 p-1 mb-2" : "w-full lg:w-1/3 p-1 mb-2"}>
                                        <FilterBox label="Cari Invoice/Pelanggan">
                                            <Search size={16} color="#94A3B8" />
                                            <TextInput
                                                className="flex-1 h-10 ml-2 text-[12px] font-semibold text-slate-700"
                                                placeholder="No. Invoice atau Nama..."
                                                placeholderTextColor="#94A3B8"
                                                value={filters.search}
                                                onChangeText={(v) => setFilter('search', v)}
                                            />
                                        </FilterBox>
                                    </View>

                                    {/* DATES */}
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Mulai">
                                            {renderDatePicker(filters.startDate, showStartPicker, setShowStartPicker, 'startDate')}
                                            {Platform.OS !== 'web' && <CalendarIcon size={16} color="#94A3B8" />}
                                        </FilterBox>
                                    </View>
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Selesai">
                                            {renderDatePicker(filters.endDate, showEndPicker, setShowEndPicker, 'endDate')}
                                            {Platform.OS !== 'web' && <CalendarIcon size={16} color="#94A3B8" />}
                                        </FilterBox>
                                    </View>

                                    {/* FILTER TIPE ORDER */}
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Tipe Order">
                                            <TouchableOpacity onPress={() => setShowTypeModal(true)} className="flex-row items-center justify-between flex-1">
                                                <Text className="text-[11px] font-bold text-slate-700 uppercase">{filters.orderType || 'ALL'}</Text>
                                                <ChevronDown size={14} color="#94A3B8" />
                                            </TouchableOpacity>
                                        </FilterBox>
                                    </View>

                                    {/* FILTER METODE BAYAR */}
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Metode Bayar">
                                            <TouchableOpacity onPress={() => setShowPaymentModal(true)} className="flex-row items-center justify-between flex-1">
                                                <Text className="text-[11px] font-bold text-slate-700 uppercase">{filters.paymentMethod || 'ALL'}</Text>
                                                <ChevronDown size={14} color="#94A3B8" />
                                            </TouchableOpacity>
                                        </FilterBox>
                                    </View>

                                    {/* FILTER STATUS ORDER */}
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Status Order">
                                            <TouchableOpacity onPress={() => setShowStatusModal(true)} className="flex-row items-center justify-between flex-1">
                                                <Text className="text-[11px] font-bold text-slate-700 uppercase">{filters.status || 'ALL'}</Text>
                                                <ChevronDown size={14} color="#94A3B8" />
                                            </TouchableOpacity>
                                        </FilterBox>
                                    </View>

                                    {/* FILTER STATUS BAYAR */}
                                    <View className="w-1/2 p-1 lg:w-1/8">
                                        <FilterBox label="Status Bayar">
                                            <TouchableOpacity onPress={() => setShowPaymentStatusModal(true)} className="flex-row items-center justify-between flex-1">
                                                <Text className="text-[11px] font-bold text-slate-700 uppercase">{filters.paymentStatus || 'ALL'}</Text>
                                                <ChevronDown size={14} color="#94A3B8" />
                                            </TouchableOpacity>
                                        </FilterBox>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>

                    {/* TABLE DATA */}
                    <View className="flex-1 bg-white border shadow-sm rounded-[24px] border-slate-200 overflow-hidden">
                        {isLoading ? (
                            <View className="items-center justify-center flex-1 py-20">
                                <ActivityIndicator size="small" color="#4F46E5" />
                                <Text className="mt-3 text-[10px] font-bold tracking-widest text-slate-400 uppercase">Menyusun Laporan...</Text>
                            </View>
                        ) : (
                            <View className="flex-1">
                                <ScrollView showsVerticalScrollIndicator={true} className="flex-1">
                                    {isDesktop ? (
                                        <View className="w-full">
                                            <View className="flex-row px-6 py-4 border-b bg-slate-50/50 border-slate-100">
                                                <TableHeader label="WAKTU & INVOICE" flex={2.5} />
                                                <TableHeader label="PELANGGAN" flex={2} />
                                                <TableHeader label="STATUS" flex={2} />
                                                <TableHeader label="TOTAL" flex={1.5} textAlign="right" />
                                                <TableHeader label="" flex={0.5} />
                                            </View>
                                            {paginatedData.map((order: any) => (
                                                <View key={order.id} className="flex-row items-center px-6 py-4 transition-all border-b border-slate-50 hover:bg-indigo-50/30">
                                                    <View style={{ flex: 2.5 }}>
                                                        <Text className="text-[11px] font-bold text-slate-400 mb-0.5 tracking-tighter">{formatWIB(order.createdAt)}</Text>
                                                        <Text className="text-xs font-black uppercase text-slate-900">{order.invoiceNumber}</Text>
                                                    </View>
                                                    <View style={{ flex: 2 }}>
                                                        <Text className="text-[13px] font-bold text-slate-700">{order.customerName || 'Walk-in Customer'}</Text>
                                                        <Text className="text-[10px] font-medium text-slate-400 italic">Kasir: {order.cashier?.fullName || '-'}</Text>
                                                    </View>
                                                    <View style={{ flex: 2, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                                                        <Badge label={order.status} color="bg-slate-100" textColor="text-slate-600" />
                                                        <Badge label={order.paymentStatus} color={order.paymentStatus === 'PAID' ? "bg-emerald-50" : "bg-rose-50"} textColor={order.paymentStatus === 'PAID' ? "text-emerald-600" : "text-rose-600"} />
                                                        <Badge label={order.paymentMethod || '-'} color="bg-indigo-50" textColor="text-indigo-600" />
                                                    </View>
                                                    <View style={{ flex: 1.5 }}>
                                                        <Text className="text-[14px] font-black text-right text-slate-900 tracking-tight">Rp {Number(order.totalAmount).toLocaleString()}</Text>
                                                    </View>
                                                    <TouchableOpacity onPress={() => setSelectedOrder(order)} className="items-end justify-center flex-0.5 ml-4">
                                                        <View className="p-2 bg-slate-100 rounded-xl">
                                                            <Eye size={16} color="#475569" />
                                                        </View>
                                                    </TouchableOpacity>
                                                </View>
                                            ))}
                                        </View>
                                    ) : (
                                        <View className="p-4">
                                            {paginatedData.map((order: any) => (
                                                <TouchableOpacity key={order.id} onPress={() => setSelectedOrder(order)} className="p-5 mb-4 bg-white border border-slate-100 rounded-[20px] shadow-sm flex-row items-center justify-between active:bg-slate-50">
                                                    <View className="flex-1">
                                                        <Text className="text-[10px] font-bold text-slate-400 mb-1">{formatWIB(order.createdAt)}</Text>
                                                        <Text className="mb-3 text-sm font-black tracking-tighter uppercase text-slate-800">{order.invoiceNumber}</Text>
                                                        <View className="flex-row flex-wrap gap-2">
                                                            <Badge label={order.status} color="bg-slate-100" textColor="text-slate-600" />
                                                            <Badge label={order.paymentStatus} color={order.paymentStatus === 'PAID' ? "bg-emerald-50" : "bg-rose-50"} textColor={order.paymentStatus === 'PAID' ? "text-emerald-600" : "text-rose-600"} />
                                                        </View>
                                                    </View>
                                                    <View className="items-end">
                                                        <Text className="font-black text-indigo-600 text-[16px]">Rp {Number(order.totalAmount).toLocaleString()}</Text>
                                                        <ChevronRight size={18} color="#CBD5E1" style={{ marginTop: 4 }} />
                                                    </View>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    )}
                                </ScrollView>

                                <View className="flex-row flex-wrap items-center justify-between px-6 py-4 border-t border-slate-100 bg-slate-50/30">
                                    <View className="flex-row items-center mb-2 md:mb-0">
                                        <Text className="text-[11px] font-bold text-slate-400 uppercase mr-3">Tampilkan</Text>
                                        <TouchableOpacity onPress={() => setShowItemsPerPageModal(true)} className="flex-row items-center px-3 py-1 bg-white border rounded-lg border-slate-200">
                                            <Text className="text-[11px] font-bold text-slate-700 mr-2">{itemsPerPage} Data</Text>
                                            <ChevronDown size={12} color="#64748B" />
                                        </TouchableOpacity>
                                    </View>
                                    <View className="flex-row items-center">
                                        <Text className="text-[11px] font-bold text-slate-400 uppercase mr-4">Hal {currentPage} dari {totalPages || 1}</Text>
                                        <View className="flex-row gap-2">
                                            <TouchableOpacity disabled={currentPage === 1} onPress={() => setCurrentPage(prev => Math.max(1, prev - 1))} className={`p-2 rounded-xl border ${currentPage === 1 ? 'border-slate-100 opacity-30' : 'border-slate-200 bg-white shadow-sm'}`}>
                                                <ChevronLeftIcon size={16} color={currentPage === 1 ? "#94A3B8" : "#4F46E5"} />
                                            </TouchableOpacity>
                                            <TouchableOpacity disabled={currentPage === totalPages || totalPages === 0} onPress={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))} className={`p-2 rounded-xl border ${currentPage === totalPages || totalPages === 0 ? 'border-slate-100 opacity-30' : 'border-slate-200 bg-white shadow-sm'}`}>
                                                <ChevronRight size={16} color={currentPage === totalPages || totalPages === 0 ? "#94A3B8" : "#4F46E5"} />
                                            </TouchableOpacity>
                                        </View>
                                    </View>
                                </View>
                            </View>
                        )}
                    </View>
                </View>
            </ScrollView>

            {/* --- MODAL DETAIL ORDER --- */}
            <Modal visible={!!selectedOrder} transparent animationType="slide">
                <View className="items-center justify-center flex-1 p-4 bg-black/60">
                    <View className="w-full max-w-lg bg-white rounded-[32px] overflow-hidden shadow-2xl">
                        <View className="flex-row items-center justify-between px-6 py-5 border-b bg-slate-50 border-slate-100">
                            <View>
                                <Text className="text-lg font-black tracking-tight text-slate-900">Detail Transaksi</Text>
                                <Text className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{selectedOrder?.invoiceNumber}</Text>
                            </View>
                            <TouchableOpacity onPress={() => setSelectedOrder(null)} className="p-2 bg-white border rounded-full border-slate-200">
                                <X size={18} color="#64748B" />
                            </TouchableOpacity>
                        </View>
                        <ScrollView className="max-h-[50vh] p-6">
                            <Text className="mb-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Daftar Item</Text>
                            {selectedOrder?.items.map((item: any, idx: number) => {
                                const itemDiscount = Number(item.discount || 0);
                                return (
                                    <View key={idx} className="pb-4 mb-4 border-b border-slate-50">
                                        <View className="flex-row items-center justify-between">
                                            <View className="flex-1 pr-4">
                                                <Text className="text-sm font-bold tracking-tight text-slate-800">{item.variant.product.name}</Text>
                                                <Text className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{item.variant.name} • <Text className="font-black text-indigo-600">{item.quantity}x</Text></Text>
                                            </View>
                                            <View className="items-end">
                                                <Text className="text-sm font-black text-slate-900">Rp {Number(item.subtotal).toLocaleString()}</Text>
                                                {itemDiscount > 0 && <Text className="text-[9px] font-bold text-rose-500 italic mt-0.5">Hemat Rp {itemDiscount.toLocaleString()}</Text>}
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                            <View className="p-6 m-4 bg-slate-900 rounded-[24px]">
                                <SummaryRow label="Subtotal Harga Normal" value={Number(selectedOrder?.subtotal) + selectedOrder?.items.reduce((acc: any, i: any) => acc + Number(i.discount), 0)} />
                                {selectedOrder?.appliedPromotions && selectedOrder.appliedPromotions.length > 0 && (
                                    <View className="mt-2 mb-2">
                                        <Text className="text-[9px] font-black text-slate-500 uppercase mb-2 tracking-tighter">Rincian Promo & Potongan:</Text>
                                        {selectedOrder.appliedPromotions.map((p: any, pIdx: number) => (
                                            <View key={pIdx} className="flex-row justify-between mb-1.5">
                                                <View className="flex-row items-center flex-1 pr-2">
                                                    <Tag size={10} color="#10B981" />
                                                    <Text className="text-[11px] font-bold text-emerald-400 ml-1.5" numberOfLines={1}>{p.promotion.name} <Text className="text-[9px] text-slate-500 italic lowercase"> ({p.promotion.type.replace('_', ' ')})</Text></Text>
                                                </View>
                                                <Text className="text-[11px] font-bold text-emerald-400">- Rp {Number(p.discountAmount).toLocaleString()}</Text>
                                            </View>
                                        ))}
                                    </View>
                                )}
                                <View className="h-[1px] bg-slate-700 my-3 border-dashed" />
                                <View className="flex-row items-center justify-between">
                                    <View>
                                        <Text className="text-[11px] font-bold tracking-widest uppercase text-slate-400">Total Akhir</Text>
                                        <Text className="text-[9px] text-slate-500 italic font-medium">{selectedOrder?.paymentMethod} • {selectedOrder?.orderType}</Text>
                                    </View>
                                    <Text className="text-2xl font-black tracking-tighter text-white">Rp {Number(selectedOrder?.totalAmount).toLocaleString()}</Text>
                                </View>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* --- MODAL DROPDOWNS --- */}
            <DropdownModal visible={showBranchModal} onClose={() => setShowBranchModal(false)} title="Pilih Cabang">
                <DropdownItem label="SEMUA CABANG (AKUMULASI)" isSelected={filters.branchId === 'all'} onPress={() => { setFilter('branchId', 'all'); setShowBranchModal(false); }} />
                {branches.map((b: any) => (
                    <DropdownItem key={b.id} label={b.name.toUpperCase()} isSelected={filters.branchId === b.id} onPress={() => { setFilter('branchId', b.id); setShowBranchModal(false); }} />
                ))}
            </DropdownModal>

            <DropdownModal visible={showTypeModal} onClose={() => setShowTypeModal(false)} title="Pilih Tipe Order">
                {['ALL', 'DINE_IN', 'TAKE_HOME', 'ONLINE'].map(type => (
                    <DropdownItem key={type} label={type} isSelected={filters.orderType === type} onPress={() => { setFilter('orderType', type); setShowTypeModal(false); }} />
                ))}
            </DropdownModal>

            <DropdownModal visible={showPaymentModal} onClose={() => setShowPaymentModal(false)} title="Pilih Metode Bayar">
                {['ALL', 'CASH', 'QRIS', 'CARD', 'TRANSFER', 'MIDTRANS', 'MARKETPLACE', 'COMPLIMENTARY'].map(method => (
                    <DropdownItem key={method} label={method} isSelected={filters.paymentMethod === method} onPress={() => { setFilter('paymentMethod', method); setShowPaymentModal(false); }} />
                ))}
            </DropdownModal>

            <DropdownModal visible={showStatusModal} onClose={() => setShowStatusModal(false)} title="Pilih Status Order">
                {['ALL', 'PENDING', 'COOKING', 'READY', 'COMPLETED', 'CANCELLED'].map(s => (
                    <DropdownItem key={s} label={s} isSelected={filters.status === s} onPress={() => { setFilter('status', s); setShowStatusModal(false); }} />
                ))}
            </DropdownModal>

            <DropdownModal visible={showPaymentStatusModal} onClose={() => setShowPaymentStatusModal(false)} title="Pilih Status Pembayaran">
                {['ALL', 'UNPAID', 'PAID', 'REFUND_PENDING', 'REFUNDED'].map(s => (
                    <DropdownItem key={s} label={s} isSelected={filters.paymentStatus === s} onPress={() => { setFilter('paymentStatus', s); setShowPaymentStatusModal(false); }} />
                ))}
            </DropdownModal>

            <DropdownModal visible={showItemsPerPageModal} onClose={() => setShowItemsPerPageModal(false)} title="Jumlah Data Per Halaman">
                {[10, 25, 50, 100].map(val => (
                    <DropdownItem key={val} label={`${val} Data`} isSelected={itemsPerPage === val} onPress={() => { setItemsPerPage(val); setShowItemsPerPageModal(false); }} />
                ))}
            </DropdownModal>

        </MainLayout>
    );
}

// --- SUB COMPONENTS ---

const DropdownModal = ({ visible, onClose, title, children }: any) => (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
        <View className="items-center justify-center flex-1 bg-black/50">
            <View className="w-11/12 max-w-sm p-6 bg-white rounded-3xl">
                <View className="flex-row items-center justify-between mb-4">
                    <Text className="text-lg font-black text-slate-800">{title}</Text>
                    <TouchableOpacity onPress={onClose}><X size={20} color="#94A3B8" /></TouchableOpacity>
                </View>
                <FlatList data={React.Children.toArray(children)} renderItem={({ item }) => item as any} keyExtractor={(_, i) => i.toString()} style={{ maxHeight: 300 }} />
            </View>
        </View>
    </Modal>
);

const DropdownItem = ({ label, isSelected, onPress }: any) => (
    <TouchableOpacity onPress={onPress} className={`flex-row items-center justify-between p-4 mb-2 rounded-xl ${isSelected ? 'bg-indigo-50 border border-indigo-200' : 'bg-slate-50'}`}>
        <Text className={`text-xs font-bold ${isSelected ? 'text-indigo-700' : 'text-slate-600'}`}>{label}</Text>
        {isSelected && <Check size={16} color="#4338ca" />}
    </TouchableOpacity>
);

function StatCard({ title, value, color, icon, isPrice, note }: any) {
    return (
        <View className="w-full">
            <View
                className={`${color} p-4 md:p-5 rounded-[24px] shadow-sm relative overflow-hidden`}
                style={{ minHeight: 110 }} // Mengunci tinggi minimal agar kartu proporsional
            >
                {/* Ikon Dekorasi Background */}
                <View className="absolute scale-[2] -right-2 -top-2 opacity-10 rotate-12">
                    {icon}
                </View>

                <View className="z-10 flex-1 justify-between">
                    <Text
                        className="text-[9px] font-black text-white/80 uppercase tracking-[1.5px]"
                        numberOfLines={1}
                    >
                        {title}
                    </Text>

                    <View>
                        <Text
                            className="text-lg md:text-xl font-black tracking-tight text-white"
                            numberOfLines={1}
                            adjustsFontSizeToFit // Otomatis mengecilkan font jika angka terlalu panjang
                        >
                            {isPrice ? `Rp ${Number(value || 0).toLocaleString()}` : (value || 0)}
                        </Text>

                        {note && (
                            <Text className="mt-1 text-[8px] font-bold text-white/60 uppercase italic" numberOfLines={1}>
                                {note}
                            </Text>
                        )}
                    </View>
                </View>
            </View>
        </View>
    );
}

function TableHeader({ label, flex, textAlign = 'left' }: any) {
    return <Text style={{ flex, textAlign }} className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">{label}</Text>;
}

function FilterBox({ label, children, flex = 1 }: any) {
    return (
        <View style={{ flex, minWidth: 150 }}>
            <Text className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1 mb-2">{label}</Text>
            <View className="flex-row items-center px-4 py-2 border bg-slate-50 border-slate-100 rounded-2xl">{children}</View>
        </View>
    );
}

function Badge({ label, color, textColor }: any) {
    return (
        <View className={`${color} px-3 py-1 rounded-lg mr-2`}>
            <Text className={`${textColor} text-[9px] font-black uppercase tracking-tighter`}>{label}</Text>
        </View>
    );
}

function SummaryRow({ label, value, isDiscount }: any) {
    return (
        <View className="flex-row justify-between mb-2">
            <Text className="text-[11px] font-bold uppercase text-slate-400">{label}</Text>
            <Text className={`${isDiscount ? 'text-rose-400' : 'text-white'} font-bold text-sm`}>{isDiscount ? '- ' : ''}Rp {Number(value || 0).toLocaleString()}</Text>
        </View>
    );
}