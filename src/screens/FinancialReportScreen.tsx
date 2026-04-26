import React, { useState, useEffect, useMemo, createElement } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, useWindowDimensions,
    ActivityIndicator, Platform, Alert, StyleSheet
} from 'react-native';
import {
    TrendingUp, Wallet, ArrowDownCircle, Download,
    Calendar, Layers, ChevronLeft, ChevronRight,
    ReceiptText, Store, Banknote, Landmark, Search,
    ArrowRight
} from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';

import MainLayout from '../components/MainLayout';
import { useFinancialStore } from '../stores/financialStore';
import { useBranchStore } from '../stores/branchStore';
import { useSettingStore } from '../stores/settingStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import XLSX from 'xlsx-js-style';

export default function LaporanKeuanganScreen() {
    const { width, height } = useWindowDimensions();
    const isDesktop = width >= 1024;
    const isTablet = width >= 768;

    const store = useFinancialStore();
    const { branches, fetchBranches } = useBranchStore();
    const { settings } = useSettingStore();

    const [user, setUser] = useState<any>(null);
    const [tabAktif, setTabAktif] = useState<'KAS' | 'PENJUALAN' | 'BELANJA'>('KAS');
    const [halamanSekarang, setHalamanSekarang] = useState(1);
    const [isExporting, setIsExporting] = useState(false);
    const [showPicker, setShowPicker] = useState<'START' | 'END' | null>(null);
    const [activeRange, setActiveRange] = useState<0 | 7 | 30 | 'custom'>(0);

    const dataPerHalaman = 10;

    useEffect(() => {
        const init = async () => {
            const userData = await AsyncStorage.getItem('user');
            if (userData) {
                const parsedUser = JSON.parse(userData);
                setUser(parsedUser);
                if (parsedUser.role !== 'OWNER') {
                    store.setFilter('branchId', parsedUser.branchId);
                } else {
                    fetchBranches();
                }
            }
            store.fetchFinancialReport();
        };
        init();
    }, []);

    useEffect(() => {
        store.fetchFinancialReport();
        setHalamanSekarang(1);
    }, [store.filters.branchId, store.filters.startDate, store.filters.endDate]);

    const dataTabelSekarang = useMemo(() => {
        const dataAsli = tabAktif === 'KAS' ? store.data?.tables.cashFlows :
            tabAktif === 'PENJUALAN' ? store.data?.tables.orders :
                store.data?.tables.expenses;
        if (!dataAsli) return [];
        const mulai = (halamanSekarang - 1) * dataPerHalaman;
        return dataAsli.slice(mulai, mulai + dataPerHalaman);
    }, [tabAktif, store.data, halamanSekarang]);

    const totalHalaman = useMemo(() => {
        const dataAsli = tabAktif === 'KAS' ? store.data?.tables.cashFlows :
            tabAktif === 'PENJUALAN' ? store.data?.tables.orders :
                store.data?.tables.expenses;
        return Math.ceil((dataAsli?.length || 0) / dataPerHalaman);
    }, [tabAktif, store.data]);

    const setRentangCepat = (hari: number) => {
        const akhir = new Date();
        const awal = new Date();
        if (hari === 0) { /* Hari ini */ }
        else if (hari === 30) { awal.setDate(1); }
        else { awal.setDate(awal.getDate() - hari); }

        const formatLocal = (d: Date) => {
            const offset = d.getTimezoneOffset();
            const local = new Date(d.getTime() - (offset * 60 * 1000));
            return local.toISOString().split('T')[0];
        };

        const startStr = formatLocal(awal);
        const endStr = formatLocal(akhir);
        setActiveRange(hari as any);
        store.setFilter('startDate', startStr);
        store.setFilter('endDate', endStr);
    };

    const formatWIB = (dateStr: string) => {
        if (!dateStr) return '-';
        const date = new Date(dateStr);
        return new Intl.DateTimeFormat('id-ID', {
            dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta'
        }).format(date);
    };

    const handleExportExcel = async () => {
        if (!store.data) return Alert.alert("Info", "Data belum dimuat.");
        setIsExporting(true);
        try {
            // ... Logic export tetap sama persis sesuai kode asal ...
            const workbook = XLSX.utils.book_new();
            const summary = store.data.summary;
            const wsSummary = XLSX.utils.aoa_to_sheet([
                ["LAPORAN KEUANGAN"], [""],
                ["TOTAL OMZET", Number(summary.totalOmzet)],
                ["LABA PENJUALAN", Number(summary.pendapatanNetto)],
                ["BIAYA BELANJA", Number(summary.totalBelanja)],
                ["PROFIT BERSIH", Number(summary.saldoAkumulasiProfit)]
            ]);
            XLSX.utils.book_append_sheet(workbook, wsSummary, "RINGKASAN");
            const fileName = `Financial_Report_${new Date().getTime()}.xlsx`;
            if (Platform.OS === 'web') { XLSX.writeFile(workbook, fileName); }
            else {
                const wbout = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' });
                const fileUri = FileSystem.cacheDirectory + fileName;
                await FileSystem.writeAsStringAsync(fileUri, wbout, { encoding: FileSystem.EncodingType.Base64 });
                await Sharing.shareAsync(fileUri);
            }
        } catch (e) { Alert.alert("Error", "Gagal ekspor."); } finally { setIsExporting(false); }
    };

    const onDateChange = (event: any, selectedDate?: Date) => {
        setShowPicker(null);
        if (selectedDate) {
            const dateStr = selectedDate.toISOString().split('T')[0];
            if (showPicker === 'START') store.setFilter('startDate', dateStr);
            if (showPicker === 'END') store.setFilter('endDate', dateStr);
            setActiveRange('custom');
        }
    };

    const KartuRingkasan = ({ judul, nilai, sub, warna, ikon, besar = false }: any) => (
        <View style={{ width: besar ? (isDesktop ? '50%' : '100%') : (isDesktop ? '25%' : isTablet ? '50%' : '100%'), padding: 4 }}>
            <View className={`bg-white p-4 lg:p-5 rounded-3xl border border-slate-100 relative overflow-hidden ${besar ? 'border-l-8 border-l-amber-500' : ''}`} style={{ elevation: 2 }}>
                <View className="flex-row items-center justify-between mb-3">
                    <View className={`p-2.5 rounded-xl ${warna}`}>{ikon}</View>
                    <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest">{judul}</Text>
                </View>
                <Text className={`${besar ? 'text-2xl' : 'text-lg'} font-black text-slate-800 tabular-nums`}>
                    {settings.currencySymbol} {Number(nilai || 0).toLocaleString('id-ID')}
                </Text>
                {sub && <Text className="text-[9px] text-slate-400 font-bold mt-1.5 italic tracking-tighter" numberOfLines={1}>{sub}</Text>}
            </View>
        </View>
    );

    return (
        <MainLayout>
            <ScrollView className="flex-1 bg-slate-50" showsVerticalScrollIndicator={false}>
                <View className="p-4 md:p-6 lg:p-8">

                    {/* --- HEADER COMPACT --- */}
                    <View className={`flex-row flex-wrap items-center justify-between mb-6 gap-y-4`}>
                        <View className="flex-row items-center">
                            <View className="w-1.5 h-8 mr-3 bg-indigo-600 rounded-full" />
                            <View>
                                <Text className="text-xl font-black tracking-tight text-slate-900 uppercase">Laporan Keuangan</Text>
                                <Text className="text-slate-400 font-bold text-[9px] uppercase">Akuntansi & Profitabilitas</Text>
                            </View>
                        </View>

                        <View className="flex-row flex-wrap items-center gap-2">
                            <View className="bg-white px-3 py-2 rounded-2xl border border-slate-100 flex-row items-center shadow-sm">
                                <Calendar size={14} color="#6366f1" />
                                <View className="flex-row items-center ml-2">
                                    {Platform.OS === 'web' ? (
                                        <View className="flex-row items-center gap-x-2">
                                            {createElement('input', {
                                                type: 'date', value: store.filters.startDate,
                                                onChange: (e: any) => { store.setFilter('startDate', e.target.value); setActiveRange('custom'); },
                                                className: "bg-transparent border-none text-[11px] font-bold text-slate-700 outline-none w-28"
                                            })}
                                            <ArrowRight size={12} color="#cbd5e1" />
                                            {createElement('input', {
                                                type: 'date', value: store.filters.endDate,
                                                onChange: (e: any) => { store.setFilter('endDate', e.target.value); setActiveRange('custom'); },
                                                className: "bg-transparent border-none text-[11px] font-bold text-slate-700 outline-none w-28"
                                            })}
                                        </View>
                                    ) : (
                                        <TouchableOpacity onPress={() => setShowPicker('START')} className="flex-row items-center">
                                            <Text className="text-[11px] font-bold text-slate-700">{store.filters.startDate}</Text>
                                            <ArrowRight size={12} color="#cbd5e1" style={{ marginHorizontal: 8 }} />
                                            <TouchableOpacity onPress={() => setShowPicker('END')}>
                                                <Text className="text-[11px] font-bold text-slate-700">{store.filters.endDate}</Text>
                                            </TouchableOpacity>
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>

                            <TouchableOpacity
                                onPress={handleExportExcel} disabled={isExporting}
                                className={`h-10 px-4 rounded-xl flex-row items-center bg-emerald-600 shadow-sm ${isExporting ? 'opacity-50' : 'active:scale-95'}`}
                            >
                                {isExporting ? <ActivityIndicator size="small" color="white" /> : <Download size={16} color="white" />}
                                <Text className="ml-2 text-[10px] font-black text-white uppercase tracking-widest">Excel</Text>
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* --- FILTER QUICKBAR --- */}
                    <View className="flex-row flex-wrap items-center justify-between mb-6 gap-3">
                        <View className="flex-row bg-slate-200/60 p-1 rounded-2xl">
                            {[{ l: 'Hari ini', v: 0 }, { l: '7 Hari', v: 7 }, { l: 'Bulan ini', v: 30 }].map(s => (
                                <TouchableOpacity key={s.l} onPress={() => setRentangCepat(s.v)}
                                    className={`px-4 py-2 rounded-xl ${activeRange === s.v ? 'bg-white shadow-sm' : ''}`}>
                                    <Text className={`text-[10px] font-black uppercase ${activeRange === s.v ? 'text-indigo-600' : 'text-slate-500'}`}>{s.l}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {user?.role === 'OWNER' && (
                            <View className="bg-white border border-slate-100 p-1 rounded-2xl flex-row items-center flex-1 max-w-[400px]">
                                <Store size={14} color="#6366f1" style={{ marginHorizontal: 10 }} />
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                    <TouchableOpacity onPress={() => store.setFilter('branchId', 'all')}
                                        className={`px-3 py-1.5 rounded-lg mr-2 ${store.filters.branchId === 'all' ? 'bg-indigo-600' : 'bg-slate-50'}`}>
                                        <Text className={`font-black text-[9px] ${store.filters.branchId === 'all' ? 'text-white' : 'text-slate-400'}`}>SEMUA</Text>
                                    </TouchableOpacity>
                                    {branches.map((b: any) => (
                                        <TouchableOpacity key={b.id} onPress={() => store.setFilter('branchId', b.id)}
                                            className={`px-3 py-1.5 rounded-lg mr-2 ${store.filters.branchId === b.id ? 'bg-indigo-600' : 'bg-slate-50'}`}>
                                            <Text className={`font-black text-[9px] ${store.filters.branchId === b.id ? 'text-white' : 'text-slate-400'}`}>{b.name.toUpperCase()}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}
                    </View>

                    {/* --- CARDS GRID --- */}
                    <View className="flex-row flex-wrap -mx-1 mb-6">
                        <KartuRingkasan judul="Omzet" nilai={store.data?.summary.totalOmzet} ikon={<TrendingUp color="white" size={16} />} warna="bg-indigo-500" sub="Penjualan Selesai" />
                        <KartuRingkasan judul="Laba" nilai={store.data?.summary.pendapatanNetto} ikon={<Wallet color="white" size={16} />} warna="bg-emerald-500" sub="Omzet - Modal" />
                        <KartuRingkasan judul="Belanja" nilai={store.data?.summary.totalBelanja} ikon={<ArrowDownCircle color="white" size={16} />} warna="bg-rose-500" sub="Biaya Operasional" />
                        <KartuRingkasan judul="Profit" nilai={store.data?.summary.saldoAkumulasiProfit} ikon={<Layers color="white" size={16} />} warna="bg-blue-600" sub="Laba - Belanja" />
                        <KartuRingkasan judul="Saldo Kas" nilai={store.data?.summary.saldoKasMurni} ikon={<Banknote color="white" size={16} />} warna="bg-slate-700" sub="Cash Flow Murni" />
                        <KartuRingkasan judul="KEKAYAAN BERSIH" nilai={store.data?.summary.saldoKeseluruhan} ikon={<Landmark color="white" size={20} />} warna="bg-amber-500" sub="Kas + Profit" besar />
                    </View>

                    {/* --- DATA SECTION --- */}
                    <View className="bg-white rounded-[32px] border border-slate-100 overflow-hidden shadow-sm min-h-[500px]">
                        <View className="flex-row p-1.5 bg-slate-50/50">
                            {[
                                { id: 'KAS', label: 'Arus Kas', icon: Banknote, color: '#4F46E5' },
                                { id: 'PENJUALAN', label: 'Penjualan', icon: ReceiptText, color: '#10B981' },
                                { id: 'BELANJA', label: 'Belanja', icon: ArrowDownCircle, color: '#F43F5E' }
                            ].map(t => (
                                <TouchableOpacity key={t.id} onPress={() => { setTabAktif(t.id as any); setHalamanSekarang(1); }}
                                    className={`flex-1 flex-row items-center justify-center py-3 rounded-2xl ${tabAktif === t.id ? 'bg-white shadow-sm border border-slate-100' : ''}`}>
                                    <t.icon size={14} color={tabAktif === t.id ? t.color : '#94A3B8'} />
                                    <Text className={`font-black text-[9px] uppercase ml-2 tracking-widest ${tabAktif === t.id ? 'text-slate-800' : 'text-slate-400'}`}>{t.label}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <View className="flex-1">
                            {store.loading ? (
                                <View className="items-center justify-center flex-1 py-20"><ActivityIndicator size="large" color="#4F46E5" /><Text className="mt-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Loading...</Text></View>
                            ) : dataTabelSekarang.length === 0 ? (
                                <View className="items-center py-20 opacity-30"><Search size={40} color="#CBD5E1" /><Text className="text-[10px] font-black uppercase mt-4">Tidak Ada Data</Text></View>
                            ) : (
                                <ScrollView horizontal showsHorizontalScrollIndicator={true}>
                                    <View className="min-w-[900px]">
                                        <View className="flex-row px-6 py-3 border-b bg-slate-50/50 border-slate-100">
                                            {tabAktif === 'KAS' && (<><Text style={styles.colDate}>TANGGAL</Text><Text style={styles.colFlex}>KATEGORI / KET</Text><Text style={styles.colType}>TIPE</Text><Text style={styles.colMoney}>NOMINAL</Text><Text style={styles.colMoney}>SALDO</Text></>)}
                                            {tabAktif === 'PENJUALAN' && (<><Text style={styles.colDate}>INVOICE</Text><Text style={styles.colDate}>TANGGAL</Text><Text style={styles.colFlex}>PELANGGAN</Text><Text style={styles.colType}>STATUS</Text><Text style={styles.colMoney}>TOTAL</Text></>)}
                                            {tabAktif === 'BELANJA' && (<><Text style={styles.colDate}>TANGGAL</Text><Text style={styles.colFlex}>ITEM / KATEGORI</Text><Text style={styles.colMoney}>TOTAL</Text></>)}
                                        </View>
                                        {dataTabelSekarang.map((item: any, idx: number) => (
                                            <View key={idx} className="flex-row items-center px-6 py-3 border-b border-slate-50">
                                                {tabAktif === 'KAS' && (<><Text style={styles.cellDate}>{formatWIB(item.date)}</Text><View style={styles.cellFlex}><Text className="text-[11px] font-black text-slate-700">{item.category}</Text><Text className="text-[9px] text-slate-400" numberOfLines={1}>{item.description}</Text></View><View style={styles.cellType}><View className={`px-2 py-0.5 rounded-md ${item.type === 'INCOME' ? 'bg-emerald-50' : 'bg-rose-50'}`}><Text className={`text-[8px] font-black ${item.type === 'INCOME' ? 'text-emerald-600' : 'text-rose-600'}`}>{item.type}</Text></View></View><Text style={[styles.cellMoney, { color: item.type === 'INCOME' ? '#059669' : '#e11d48' }]}>{item.type === 'INCOME' ? '+' : '-'} {Number(item.amount).toLocaleString('id-ID')}</Text><Text style={styles.cellMoney}>{Number(item.currentBalance).toLocaleString('id-ID')}</Text></>)}
                                                {tabAktif === 'PENJUALAN' && (<><Text style={styles.cellDateBold}>{item.invoiceNumber}</Text><Text style={styles.cellDate}>{formatWIB(item.createdAt)}</Text><Text style={styles.cellFlexBold}>{item.customerName || 'Guest'}</Text><View style={styles.cellType}><Text className="text-[8px] font-black bg-slate-100 px-2 py-0.5 rounded text-slate-500">{item.status}</Text></View><Text style={[styles.cellMoney, { color: '#4f46e5' }]}>{Number(item.totalAmount).toLocaleString('id-ID')}</Text></>)}
                                                {tabAktif === 'BELANJA' && (<><Text style={styles.cellDate}>{formatWIB(item.date)}</Text><View style={styles.cellFlex}><Text className="text-[11px] font-black text-slate-700" numberOfLines={1}>{item.description}</Text><Text className="text-[9px] text-slate-400">{item.category}</Text></View><Text style={[styles.cellMoney, { color: '#e11d48' }]}>{Number(item.amount).toLocaleString('id-ID')}</Text></>)}
                                            </View>
                                        ))}
                                    </View>
                                </ScrollView>
                            )}
                        </View>

                        {/* --- PAGINATION --- */}
                        <View className="flex-row items-center justify-between p-4 border-t border-slate-50 bg-slate-50/30">
                            <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest">HLM {halamanSekarang} / {totalHalaman || 1}</Text>
                            <View className="flex-row gap-2">
                                <TouchableOpacity disabled={halamanSekarang === 1} onPress={() => setHalamanSekarang(p => Math.max(1, p - 1))}
                                    className={`p-1.5 rounded-lg border ${halamanSekarang === 1 ? 'border-slate-100 opacity-40' : 'bg-white border-slate-200 shadow-sm active:bg-slate-50'}`}>
                                    <ChevronLeft size={16} color="#64748B" />
                                </TouchableOpacity>
                                <TouchableOpacity disabled={halamanSekarang >= totalHalaman} onPress={() => setHalamanSekarang(p => Math.min(totalHalaman, p + 1))}
                                    className={`p-1.5 rounded-lg border ${halamanSekarang >= totalHalaman ? 'border-slate-100 opacity-40' : 'bg-white border-slate-200 shadow-sm active:bg-slate-50'}`}>
                                    <ChevronRight size={16} color="#64748B" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    </View>
                </View>
                <View className="h-20" />
            </ScrollView>

            {showPicker && Platform.OS !== 'web' && (
                <DateTimePicker
                    value={showPicker === 'START' ? new Date(store.filters.startDate) : new Date(store.filters.endDate)}
                    mode="date" display="default" onChange={onDateChange}
                />
            )}
        </MainLayout>
    );
}

const styles = StyleSheet.create({
    colDate: { width: 130, fontSize: 9, fontWeight: '900', color: '#94a3b8' },
    colFlex: { flex: 1, fontSize: 9, fontWeight: '900', color: '#94a3b8' },
    colType: { width: 80, fontSize: 9, fontWeight: '900', color: '#94a3b8', textAlign: 'center' },
    colMoney: { width: 120, fontSize: 9, fontWeight: '900', color: '#94a3b8', textAlign: 'right' },
    cellDate: { width: 130, fontSize: 11, color: '#64748b', fontWeight: '600' },
    cellDateBold: { width: 130, fontSize: 11, color: '#1e293b', fontWeight: '900' },
    cellFlex: { flex: 1, paddingRight: 16 },
    cellFlexBold: { flex: 1, fontSize: 11, color: '#475569', fontWeight: '800' },
    cellType: { width: 80, alignItems: 'center' },
    cellMoney: { width: 120, fontSize: 11, fontWeight: '900', color: '#334155', textAlign: 'right', fontVariant: ['tabular-nums'] },
});