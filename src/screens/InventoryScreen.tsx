import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Modal, ActivityIndicator, useWindowDimensions, RefreshControl, Image, Platform, KeyboardAvoidingView } from 'react-native';
import { Search, Package, ChevronDown, ChevronUp, Plus, Minus, History, X, AlertCircle, Save, CheckCircle2, MapPin, Store, ArrowRightLeft, User } from 'lucide-react-native';
import MainLayout from '../components/MainLayout';
import { useInventoryStore } from '../stores/inventoryStore';
import { useBranchStore } from '../stores/branchStore';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function InventoryScreen() {
    const { width, height } = useWindowDimensions();

    // --- RESPONSIVE BREAKPOINTS ---
    const isDesktop = width >= 1024;
    const isTablet = width >= 768 && width < 1024;
    const isMobile = width < 768;
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    // Store
    const {
        products, loading, fetchInventory, adjustStock,
        historyLogs, loadingHistory, loadingMoreHistory, fetchHistory, loadMoreHistory
    } = useInventoryStore();
    const { branches, fetchBranches } = useBranchStore();

    // Local State
    const [user, setUser] = useState<any>(null);
    const [search, setSearch] = useState('');
    const [selectedBranch, setSelectedBranch] = useState<string>('');
    const [selectedBranchName, setSelectedBranchName] = useState<string>('');
    const [showBranchModal, setShowBranchModal] = useState(false);
    const [expandedProducts, setExpandedProducts] = useState<number[]>([]);

    // Modal Adjust State
    const [adjustModalVisible, setAdjustModalVisible] = useState(false);
    const [selectedVariant, setSelectedVariant] = useState<any>(null);
    const [adjustType, setAdjustType] = useState<'STOCK_IN' | 'STOCK_OUT' | 'ADJUSTMENT'>('STOCK_IN');
    const [adjustQty, setAdjustQty] = useState('');
    const [adjustReason, setAdjustReason] = useState('');
    const [submitting, setSubmitting] = useState(false);

    // Modal History State
    const [historyModalVisible, setHistoryModalVisible] = useState(false);

    // --- INIT ---
    useEffect(() => {
        const init = async () => {
            const u = await AsyncStorage.getItem('user');
            if (u) {
                const parsed = JSON.parse(u);
                setUser(parsed);

                let targetBranchId = parsed.branch?.id || parsed.branchId;
                let targetBranchName = parsed.branch?.name || 'Cabang Aktif';

                if (parsed.role === 'OWNER') {
                    await fetchBranches();
                    const allBranches = useBranchStore.getState().branches;
                    if (allBranches.length > 0) {
                        targetBranchId = allBranches[0].id;
                        targetBranchName = allBranches[0].name;
                    }
                }

                setSelectedBranch(targetBranchId);
                setSelectedBranchName(targetBranchName);
                if (targetBranchId) fetchInventory(targetBranchId);
            }
        };
        init();
    }, []);

    useEffect(() => {
        if (selectedBranch) fetchInventory(selectedBranch, search);
    }, [selectedBranch]);

    const handleRefresh = () => fetchInventory(selectedBranch, search);

    const changeBranch = (branch: any) => {
        setSelectedBranch(branch.id);
        setSelectedBranchName(branch.name);
        setShowBranchModal(false);
    };

    const toggleExpand = (id: number) => {
        setExpandedProducts(prev => prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]);
    };

    const openAdjustModal = (variant: any) => {
        setSelectedVariant(variant);
        setAdjustQty('');
        setAdjustReason('');
        setAdjustType('STOCK_IN');
        setAdjustModalVisible(true);
    };

    const openHistoryModal = (variant: any) => {
        const branchIdToUse = selectedBranch || user?.branchId;
        if (!branchIdToUse) return alert("Data cabang belum siap.");
        setSelectedVariant(variant);
        fetchHistory(branchIdToUse, variant.id, 1);
        setHistoryModalVisible(true);
    };

    const submitAdjustment = async () => {
        if (!adjustQty || parseInt(adjustQty) <= 0) return alert("Jumlah minimal 1");
        const branchIdToUse = selectedBranch || user?.branchId;
        if (!branchIdToUse) return alert("Cabang tidak valid.");

        setSubmitting(true);
        const res = await adjustStock({
            branchId: branchIdToUse,
            variantId: selectedVariant.id,
            quantity: parseInt(adjustQty),
            type: adjustType,
            reason: adjustReason
        });

        setSubmitting(false);
        if (res.success) {
            setAdjustModalVisible(false);
            handleRefresh();
        } else {
            alert(res.message);
        }
    };

    // --- UI HELPERS ---
    const StockBadge = ({ current, min }: { current: number, min: number }) => {
        const isLow = current <= min;
        return (
            <View className={`px-1.5 py-0.5 rounded-md ${isLow ? 'bg-rose-100' : 'bg-emerald-100'}`}>
                <Text className={`text-[8px] font-black uppercase ${isLow ? 'text-rose-700' : 'text-emerald-700'}`}>
                    {isLow ? 'MENIPIS' : 'AMAN'}
                </Text>
            </View>
        );
    };

    const renderProductItem = ({ item }: any) => {
        const itemWidth = 100 / numColumns;
        const isExpanded = expandedProducts.includes(item.id);

        const Content = () => {
            if (!item.hasVariants && item.variants.length > 0) {
                const v = item.variants[0];
                return (
                    <View className="flex-row items-center justify-between p-3.5 bg-white border border-slate-100 rounded-2xl shadow-sm">
                        <View className="flex-1 pr-2">
                            <Text className="mb-0.5 text-sm font-black text-slate-800 uppercase italic" numberOfLines={1}>{item.name}</Text>
                            <View className="flex-row items-center gap-2">
                                <Text className="text-[9px] font-bold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">SKU: {v.sku || '-'}</Text>
                                <StockBadge current={v.currentStock} min={v.minStock} />
                            </View>
                        </View>
                        <View className="items-end mr-3">
                            <Text className="text-[8px] text-slate-400 uppercase font-black mb-0.5">Stok</Text>
                            <Text className={`text-lg font-black ${v.currentStock <= v.minStock ? 'text-rose-500' : 'text-slate-800'}`}>{v.currentStock}</Text>
                        </View>
                        <View className="flex-row gap-1.5">
                            <TouchableOpacity onPress={() => openHistoryModal(v)} className="p-2 bg-slate-50 rounded-lg border border-slate-100 active:bg-slate-200">
                                <History size={16} color="#64748B" />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={() => openAdjustModal(v)} className="p-2 bg-indigo-50 rounded-lg border border-indigo-100 active:bg-indigo-100">
                                <ArrowRightLeft size={16} color="#4F46E5" />
                            </TouchableOpacity>
                        </View>
                    </View>
                );
            }

            return (
                <View className="overflow-hidden bg-white border border-slate-100 rounded-2xl shadow-sm">
                    <TouchableOpacity onPress={() => toggleExpand(item.id)} className="flex-row items-center justify-between p-3.5 bg-slate-50/50">
                        <View className="flex-1">
                            <Text className="text-sm font-black text-slate-800 uppercase italic" numberOfLines={1}>{item.name}</Text>
                            <Text className="text-[9px] text-slate-400 font-bold uppercase tracking-widest">{item.variants.length} Varian Tersedia</Text>
                        </View>
                        {isExpanded ? <ChevronUp size={16} color="#94A3B8" /> : <ChevronDown size={16} color="#94A3B8" />}
                    </TouchableOpacity>
                    {isExpanded && (
                        <View className="p-1.5 bg-white">
                            {item.variants.map((v: any) => (
                                <View key={v.id} className="flex-row items-center justify-between p-2.5 border-b border-slate-50 last:border-0">
                                    <View className="flex-1">
                                        <Text className="text-xs font-bold text-slate-700">{v.name}</Text>
                                        <View className="flex-row items-center gap-2 mt-0.5">
                                            <Text className="text-[8px] text-slate-300 font-bold">#{v.sku || '-'}</Text>
                                            <StockBadge current={v.currentStock} min={v.minStock} />
                                        </View>
                                    </View>
                                    <Text className={`font-black text-sm mr-3 ${v.currentStock <= v.minStock ? 'text-rose-500' : 'text-slate-800'}`}>{v.currentStock}</Text>
                                    <View className="flex-row gap-1.5">
                                        <TouchableOpacity onPress={() => openHistoryModal(v)} className="p-1.5 rounded-md bg-slate-50 border border-slate-100"><History size={14} color="#64748B" /></TouchableOpacity>
                                        <TouchableOpacity onPress={() => openAdjustModal(v)} className="p-1.5 rounded-md bg-indigo-50 border border-indigo-100"><ArrowRightLeft size={14} color="#4F46E5" /></TouchableOpacity>
                                    </View>
                                </View>
                            ))}
                        </View>
                    )}
                </View>
            );
        };

        return (
            <View style={{ width: `${itemWidth}%`, padding: 6 }}>
                <Content />
            </View>
        );
    };

    return (
        <MainLayout>
            <View className="flex-1 bg-slate-50">
                {/* --- HEADER COMPACT & RESPONSIVE --- */}
                <View className="bg-white border-b border-slate-100 shadow-sm z-10 rounded-b-[30px]">
                    <View className="p-4 md:p-6">
                        {/* Container Utama: Menggunakan flex-row jika layar lebar (Tablet/Desktop) */}
                        <View className={`${width >= 768 ? 'flex-row items-center justify-between' : 'flex-col'} gap-3 md:gap-4`}>

                            {/* BAGIAN KIRI: JUDUL */}
                            <View className="flex-shrink-0">
                                <Text className="text-[9px] font-black text-indigo-500 uppercase tracking-[2px] mb-0.5">Inventory</Text>
                                <Text className="text-lg md:text-xl font-black text-slate-900 tracking-tighter uppercase">Stok Produk</Text>
                            </View>

                            {/* BAGIAN KANAN: SEARCH & SELECTOR (Fix Terpotong) */}
                            <View
                                className={`flex-row items-center gap-2 ${width >= 768 ? 'flex-1 justify-end ml-4' : 'w-full'}`}
                            >
                                {/* SEARCH INPUT */}
                                <View className="flex-1 flex-row items-center px-3 bg-slate-50 border border-slate-200 h-10 rounded-xl shadow-inner">
                                    <Search size={14} color="#94A3B8" />
                                    <TextInput
                                        className="flex-1 ml-2 text-xs font-semibold text-slate-700 py-0"
                                        placeholder="Cari..."
                                        placeholderTextColor="#94A3B8"
                                        value={search}
                                        onChangeText={(text) => {
                                            setSearch(text);
                                            const branchId = selectedBranch || user?.branchId;
                                            if (branchId) fetchInventory(branchId, text);
                                        }}
                                        // Fix untuk Android agar teks tidak terpotong vertikal
                                        style={Platform.OS === 'web' ? { outline: 'none' } as any : { textAlignVertical: 'center' }}
                                    />
                                </View>

                                {/* SELECTOR CABANG - Dioptimalkan untuk Tablet */}
                                {user?.role === 'OWNER' && (
                                    <TouchableOpacity
                                        onPress={() => setShowBranchModal(true)}
                                        // PENTING: flex-shrink-0 agar tidak mengecil dihimpit search bar
                                        className="flex-row items-center bg-indigo-600 px-3 h-10 rounded-xl shadow-md flex-shrink-0"
                                        style={{
                                            // Lebar dinamis: Desktop 200, Tablet 170, Mobile 130
                                            width: isDesktop ? 200 : width >= 768 ? 170 : 130,
                                            maxWidth: isDesktop ? 250 : 200
                                        }}
                                    >
                                        <Store size={12} color="white" />
                                        <Text
                                            className="ml-2 text-[10px] font-black text-white uppercase flex-1"
                                            numberOfLines={1}
                                            ellipsizeMode="tail"
                                        >
                                            {selectedBranchName}
                                        </Text>
                                        <ChevronDown size={12} color="white" className="ml-1" />
                                    </TouchableOpacity>
                                )}

                                {/* TAMPILAN MANAGER (Static) */}
                                {user?.role !== 'OWNER' && (
                                    <View
                                        className="flex-row items-center bg-slate-100 border border-slate-200 px-3 h-10 rounded-xl flex-shrink-0"
                                        style={{ width: width >= 768 ? 160 : 120 }}
                                    >
                                        <MapPin size={12} color="#64748B" />
                                        <Text className="ml-2 text-[10px] font-black text-slate-500 uppercase flex-1" numberOfLines={1}>
                                            {selectedBranchName}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>
                </View>

                {/* --- LIST AREA --- */}
                {loading && products.length === 0 ? (
                    <View className="items-center justify-center flex-1">
                        <ActivityIndicator size="large" color="#4F46E5" />
                        <Text className="mt-4 text-[10px] font-black tracking-widest uppercase text-slate-400">Memuat Stok...</Text>
                    </View>
                ) : (
                    <FlatList
                        key={numColumns}
                        numColumns={numColumns}
                        data={products}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={renderProductItem}
                        contentContainerStyle={{ padding: 10, paddingBottom: 100, maxWidth: 1200, alignSelf: 'center', width: '100%' }}
                        refreshControl={<RefreshControl refreshing={loading} onRefresh={handleRefresh} />}
                        ListEmptyComponent={
                            <View className="items-center mt-20 opacity-30">
                                <Package size={60} color="#CBD5E1" />
                                <Text className="mt-4 text-xs font-black uppercase text-slate-400">Produk tidak ditemukan</Text>
                            </View>
                        }
                    />
                )}
            </View>

            {/* --- MODAL ADJUSTMENT RESPONSIVE --- */}
            <Modal visible={adjustModalVisible} transparent animationType="fade" onRequestClose={() => setAdjustModalVisible(false)}>
                <View className="items-center justify-center flex-1 p-4 bg-black/60">
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="w-full max-w-md">
                        <View className="bg-white rounded-[24px] p-5 shadow-2xl overflow-hidden">
                            <View className="flex-row items-center justify-between mb-5">
                                <Text className="text-base font-black text-slate-800 uppercase italic">Update Stok</Text>
                                <TouchableOpacity onPress={() => setAdjustModalVisible(false)} className="p-1.5 rounded-full bg-slate-100">
                                    <X size={16} color="#64748B" />
                                </TouchableOpacity>
                            </View>

                            <View className="flex-row items-center p-3 mb-5 bg-slate-50 border border-slate-100 rounded-xl">
                                <View className="items-center justify-center w-10 h-10 mr-3 bg-white border border-slate-200 rounded-lg shadow-sm">
                                    <Package size={18} color="#64748B" />
                                </View>
                                <View className="flex-1">
                                    <Text className="text-[11px] font-black text-slate-800 uppercase" numberOfLines={1}>{selectedVariant?.name}</Text>
                                    <Text className="text-[9px] text-slate-500 font-bold uppercase">Tersedia: <Text className="text-indigo-600">{selectedVariant?.currentStock}</Text></Text>
                                </View>
                            </View>

                            <View className="flex-row p-1 mb-5 bg-slate-100 rounded-xl">
                                {['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT'].map((type: any) => (
                                    <TouchableOpacity key={type} onPress={() => setAdjustType(type)} className={`flex-1 py-2.5 rounded-lg items-center ${adjustType === type ? 'bg-white shadow-sm' : ''}`}>
                                        <Text className={`text-[8px] font-black uppercase ${adjustType === type ? (type === 'STOCK_IN' ? 'text-emerald-600' : type === 'STOCK_OUT' ? 'text-rose-600' : 'text-amber-600') : 'text-slate-400'}`}>
                                            {type === 'STOCK_IN' ? 'MASUK' : type === 'STOCK_OUT' ? 'KELUAR' : 'OPNAME'}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <View className="mb-4">
                                <Text className="text-[9px] font-black text-slate-400 uppercase mb-1.5 ml-1">{adjustType === 'ADJUSTMENT' ? 'JUMLAH STOK FISIK ASLI' : 'JUMLAH PERUBAHAN'}</Text>
                                <TextInput
                                    className="px-4 text-xl font-black bg-slate-50 border border-slate-200 rounded-xl h-12 text-slate-800"
                                    keyboardType="numeric" placeholder="0" value={adjustQty} onChangeText={setAdjustQty}
                                />
                            </View>

                            <View className="mb-6">
                                <Text className="text-[9px] font-black text-slate-400 uppercase mb-1.5 ml-1">ALASAN / KETERANGAN</Text>
                                <TextInput
                                    className="px-4 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl h-11 text-slate-700"
                                    placeholder="..." value={adjustReason} onChangeText={setAdjustReason}
                                />
                            </View>

                            <TouchableOpacity onPress={submitAdjustment} disabled={submitting} className="flex-row items-center justify-center bg-indigo-600 shadow-lg h-12 rounded-xl active:scale-95">
                                {submitting ? <ActivityIndicator color="white" size="small" /> : (
                                    <><Save size={16} color="white" className="mr-2" /><Text className="text-[11px] font-black tracking-widest text-white uppercase">Simpan Perubahan</Text></>
                                )}
                            </TouchableOpacity>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            {/* --- MODAL HISTORY TIMELINE --- */}
            <Modal visible={historyModalVisible} transparent animationType="slide" onRequestClose={() => setHistoryModalVisible(false)}>
                <View className="justify-end flex-1 bg-black/60">
                    <View style={{ height: isDesktop ? '90%' : '85%', maxWidth: isDesktop ? 600 : '100%', alignSelf: 'center', width: '100%' }} className="bg-white rounded-t-[30px] overflow-hidden shadow-2xl">
                        <View className="z-10 flex-row items-center justify-between p-5 border-b border-slate-50 bg-white">
                            <View>
                                <Text className="text-lg font-black text-slate-800 uppercase italic">Riwayat Stok</Text>
                                <Text className="text-[10px] font-bold uppercase text-slate-400 tracking-tighter" numberOfLines={1}>{selectedVariant?.name}</Text>
                            </View>
                            <TouchableOpacity onPress={() => setHistoryModalVisible(false)} className="p-2 rounded-full bg-slate-50"><X size={18} color="#64748B" /></TouchableOpacity>
                        </View>

                        {loadingHistory ? (
                            <View className="mt-10"><ActivityIndicator size="large" color="#4F46E5" /></View>
                        ) : (
                            <FlatList
                                data={historyLogs}
                                keyExtractor={item => item.id}
                                contentContainerStyle={{ padding: 20, paddingBottom: 50 }}
                                showsVerticalScrollIndicator={false}
                                onEndReached={() => {
                                    const branchIdToUse = selectedBranch || user?.branchId;
                                    if (selectedVariant && branchIdToUse) loadMoreHistory(branchIdToUse, selectedVariant.id);
                                }}
                                onEndReachedThreshold={0.5}
                                ListFooterComponent={loadingMoreHistory ? <ActivityIndicator size="small" color="#4F46E5" className="py-4" /> : null}
                                renderItem={({ item, index }) => {
                                    const isLast = index === historyLogs.length - 1;
                                    const isPlus = item.changeQty > 0;
                                    return (
                                        <View className="flex-row">
                                            <View className="items-center mr-4">
                                                <View className={`w-8 h-8 rounded-full items-center justify-center border-4 border-white shadow-sm ${item.type === 'STOCK_IN' ? 'bg-emerald-100' : item.type === 'STOCK_OUT' ? 'bg-rose-100' : 'bg-amber-100'}`}>
                                                    {item.type === 'STOCK_IN' ? <Plus size={12} color="#10B981" /> : item.type === 'STOCK_OUT' ? <Minus size={12} color="#F43F5E" /> : <AlertCircle size={12} color="#D97706" />}
                                                </View>
                                                {!isLast && <View className="w-[1.5px] flex-1 bg-slate-50 -my-1" />}
                                            </View>
                                            <View className="flex-1 pb-6">
                                                <View className="flex-row items-start justify-between">
                                                    <View className="flex-1 mr-2">
                                                        <Text className="text-xs font-black text-slate-800 uppercase">
                                                            {item.type === 'STOCK_IN' ? 'Barang Masuk' : item.type === 'STOCK_OUT' ? 'Barang Keluar' : item.type === 'TRANSACTION' ? 'Penjualan POS' : 'Opname Manual'}
                                                        </Text>
                                                        <Text className="text-[9px] text-slate-400 font-bold mt-0.5">{new Date(item.createdAt).toLocaleString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text>
                                                    </View>
                                                    <Text className={`font-black text-sm ${isPlus ? 'text-emerald-600' : 'text-rose-500'}`}>{isPlus ? '+' : ''}{item.changeQty}</Text>
                                                </View>
                                                <View className="bg-slate-50 p-2.5 rounded-xl mt-2 border border-slate-100">
                                                    {item.reason && <Text className="mb-1.5 text-[10px] italic font-bold text-slate-500 leading-tight">"{item.reason}"</Text>}
                                                    <View className="flex-row items-center justify-between">
                                                        <View className="flex-row items-center">
                                                            <User size={10} color="#94A3B8" className="mr-1" />
                                                            <Text className="text-[9px] text-slate-400 font-black uppercase">{item.performer?.fullName?.split(' ')[0] || 'System'}</Text>
                                                        </View>
                                                        <Text className="text-[9px] text-slate-400 font-bold">Saldo: <Text className="text-slate-700 font-black">{item.finalStock}</Text></Text>
                                                    </View>
                                                </View>
                                            </View>
                                        </View>
                                    );
                                }}
                            />
                        )}
                    </View>
                </View>
            </Modal>

            {/* --- MODAL BRANCH SELECTION --- */}
            <Modal visible={showBranchModal} transparent animationType="fade">
                <View className="items-center justify-center flex-1 p-6 bg-black/60">
                    <View className="bg-white w-full max-w-sm rounded-[32px] p-6 shadow-2xl">
                        <Text className="mb-4 text-base font-black text-slate-800 uppercase italic">Pilih Lokasi Stok</Text>
                        <FlatList
                            data={branches}
                            keyExtractor={item => item.id}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    onPress={() => changeBranch(item)}
                                    className={`flex-row items-center p-3.5 mb-2 rounded-xl border ${selectedBranch === item.id ? 'bg-indigo-50 border-indigo-200' : 'bg-slate-50 border-slate-100'}`}
                                >
                                    <Store size={16} color={selectedBranch === item.id ? '#4F46E5' : '#64748B'} className="mr-3" />
                                    <Text className={`font-black text-xs uppercase flex-1 ${selectedBranch === item.id ? 'text-indigo-700' : 'text-slate-600'}`}>{item.name}</Text>
                                    {selectedBranch === item.id && <CheckCircle2 size={16} color="#4F46E5" />}
                                </TouchableOpacity>
                            )}
                        />
                        <TouchableOpacity onPress={() => setShowBranchModal(false)} className="items-center mt-4 py-2"><Text className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Tutup</Text></TouchableOpacity>
                    </View>
                </View>
            </Modal>
        </MainLayout>
    );
}