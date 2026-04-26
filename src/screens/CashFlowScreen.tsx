import React, { useEffect, useState, useMemo, createElement, useRef } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity, ActivityIndicator,
    Modal, KeyboardAvoidingView, Platform, useWindowDimensions, RefreshControl, Image
} from 'react-native';
import {
    Plus, TrendingUp, TrendingDown, Trash2, Edit3, X,
    Wallet, ArrowUpCircle, ArrowDownCircle, PieChart, Filter, Calendar as CalendarIcon,
    Camera as CameraIcon, UploadCloud, RefreshCw, Check, Receipt, ChevronRight
} from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format, startOfMonth } from 'date-fns';
import { id } from 'date-fns/locale';

import MainLayout from '../components/MainLayout';
import MyInput from '../components/MyInput';
import { CustomToast } from '../components/CustomToast';
import ConfirmationModal from '../components/ConfirmationModal';
import BranchSelector from '../components/BranchSelector';
import { useCashFlowStore } from '../stores/cashFlowStore';
import { useHRStore } from '../stores/hrStore';
import { useSettingStore } from '../stores/settingStore';
import api from '../api/api';

// --- KOMPONEN KAMERA UNIVERSAL (WEB & ANDROID) ---
const UniversalCamera = ({ visible, onClose, onCaptured }: any) => {
    const [permission, requestPermission] = useCameraPermissions();
    const [facing, setFacing] = useState<any>('back');
    const cameraRef = useRef<any>(null);

    if (!visible) return null;
    if (!permission || !permission.granted) {
        return (
            <Modal visible={visible}>
                <View className="items-center justify-center flex-1 p-6 bg-white">
                    <Text className="mb-4 font-bold text-center">Butuh izin kamera untuk lanjut.</Text>
                    <TouchableOpacity onPress={requestPermission} className="px-8 py-3 bg-indigo-600 rounded-xl">
                        <Text className="font-bold text-white">Beri Izin</Text>
                    </TouchableOpacity>
                </View>
            </Modal>
        );
    }

    const takePicture = async () => {
        if (cameraRef.current) {
            const photo = await cameraRef.current.takePictureAsync({ quality: 0.5 });
            onCaptured(photo.uri);
            onClose();
        }
    };

    return (
        <Modal visible={visible} animationType="slide">
            <View className="flex-1 bg-black">
                <CameraView ref={cameraRef} style={{ flex: 1 }} facing={facing}>
                    <View className="justify-between flex-1 p-8">
                        <TouchableOpacity onPress={onClose} className="items-center justify-center w-10 h-10 rounded-full bg-black/50">
                            <X color="white" size={24} />
                        </TouchableOpacity>
                        <View className="flex-row items-center justify-around pb-10">
                            <TouchableOpacity onPress={() => setFacing(facing === 'back' ? 'front' : 'back')} className="items-center justify-center rounded-full w-14 h-14 bg-white/20">
                                <RefreshCw color="white" size={24} />
                            </TouchableOpacity>
                            <TouchableOpacity onPress={takePicture} className="items-center justify-center w-20 h-20 bg-white border-8 rounded-full border-white/30" />
                            <View className="w-14 h-14" />
                        </View>
                    </View>
                </CameraView>
            </View>
        </Modal>
    );
};

export default function CashFlowScreen() {
    const { cashFlows, fetchCashFlows, isLoading, saveCashFlow, deleteCashFlow } = useCashFlowStore();
    const { branches, fetchBranches } = useHRStore();
    const { settings } = useSettingStore();
    const { width: windowWidth } = useWindowDimensions();

    const isTablet = windowWidth >= 768;
    const primaryColor = settings.themePrimaryColor || '#4F46E5';

    const [user, setUser] = useState<any>(null);
    const [selectedBranchId, setSelectedBranchId] = useState<string>('all');
    const [modalVisible, setModalVisible] = useState(false);
    const [showCamera, setShowCamera] = useState(false);
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });
    const [confirmDelete, setConfirmDelete] = useState({ visible: false, id: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);

    // --- STATE FILTER TANGGAL ---
    const [filterDates, setFilterDates] = useState({
        startDate: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
        endDate: format(new Date(), 'yyyy-MM-dd')
    });
    const [showPicker, setShowPicker] = useState<{ visible: boolean, field: 'startDate' | 'endDate' }>({ visible: false, field: 'startDate' });

    const [formData, setFormData] = useState<any>({
        id: '',
        amount: '',
        type: 'INCOME' as 'INCOME' | 'EXPENSE',
        category: '',
        description: '',
        branchId: '',
        receiptUrl: ''
    });

    const stats = useMemo(() => {
        const income = cashFlows.filter(i => i.type === 'INCOME').reduce((acc, curr) => acc + Number(curr.amount), 0);
        const expense = cashFlows.filter(i => i.type === 'EXPENSE').reduce((acc, curr) => acc + Number(curr.amount), 0);
        return { income, expense, balance: income - expense };
    }, [cashFlows]);

    useEffect(() => {
        const init = async () => {
            const storedUser = await AsyncStorage.getItem('user');
            if (storedUser) {
                const parsed = JSON.parse(storedUser);
                setUser(parsed);
                const initialBranch = parsed.role === 'OWNER' ? 'all' : parsed.branchId;
                setSelectedBranchId(initialBranch);
                if (parsed.role === 'OWNER') fetchBranches();

                // Fetch awal dengan filter tanggal default
                fetchCashFlows({
                    branchId: initialBranch,
                    startDate: filterDates.startDate,
                    endDate: filterDates.endDate
                });
            }
        };
        init();
    }, []);

    const formatCurrency = (val: number) => {
        return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val);
    };

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') return setToast({ visible: true, message: "Izin galeri ditolak", type: 'error' });
        let result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, aspect: [1, 1], quality: 0.5 });
        if (!result.canceled) setFormData({ ...formData, receiptUrl: result.assets[0].uri });
    };

    const handleOpenModal = (item?: any) => {
        if (item) {
            setFormData({ id: item.id, amount: item.amount.toString(), type: item.type, category: item.category || '', description: item.description || '', branchId: item.branchId, receiptUrl: item.receiptUrl || '' });
        } else {
            setFormData({ id: '', amount: '', type: 'INCOME', category: '', description: '', branchId: selectedBranchId === 'all' ? (user?.branchId || '') : selectedBranchId, receiptUrl: '' });
        }
        setModalVisible(true);
    };

    const handleSave = async () => {
        if (!formData.amount || !formData.category || (!formData.branchId && user?.role === 'OWNER')) {
            setToast({ visible: true, message: "Lengkapi nominal, kategori, dan cabang", type: 'error' });
            return;
        }
        setIsSubmitting(true);
        try {
            const dataToUpload = new FormData();
            dataToUpload.append('amount', formData.amount);
            dataToUpload.append('type', formData.type);
            dataToUpload.append('category', formData.category);
            dataToUpload.append('description', formData.description);
            dataToUpload.append('branchId', formData.branchId);
            if (formData.id) dataToUpload.append('id', formData.id);
            (dataToUpload as any).receiptUrl = formData.receiptUrl;
            (dataToUpload as any).id = formData.id;

            await saveCashFlow(dataToUpload);
            setModalVisible(false);
            fetchCashFlows({ branchId: selectedBranchId, startDate: filterDates.startDate, endDate: filterDates.endDate });
            setToast({ visible: true, message: "Transaksi kas berhasil disimpan", type: 'success' });
        } catch (e) {
            setToast({ visible: true, message: "Gagal menyimpan data", type: 'error' });
        } finally { setIsSubmitting(false); }
    };

    const applyFilter = (newDates: any) => {
        fetchCashFlows({
            branchId: selectedBranchId,
            startDate: newDates.startDate,
            endDate: newDates.endDate
        });
    };

    return (
        <MainLayout>
            <CustomToast visible={toast.visible} message={toast.message} type={toast.type} onHide={() => setToast({ ...toast, visible: false })} />

            <ConfirmationModal
                visible={confirmDelete.visible}
                title="Hapus Transaksi"
                message="Data ini akan dihapus permanen. Lanjutkan?"
                isDanger
                onConfirm={async () => {
                    await deleteCashFlow(confirmDelete.id);
                    fetchCashFlows({ branchId: selectedBranchId, startDate: filterDates.startDate, endDate: filterDates.endDate });
                    setConfirmDelete({ visible: false, id: '' });
                    setToast({ visible: true, message: "Data berhasil dihapus", type: 'success' });
                }}
                onCancel={() => setConfirmDelete({ visible: false, id: '' })}
            />

            <View className="flex-1 bg-slate-50">
                <ScrollView
                    className="flex-1"
                    contentContainerStyle={{ padding: isTablet ? 24 : 16 }}
                    showsVerticalScrollIndicator={false}
                    refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => fetchCashFlows({ branchId: selectedBranchId, startDate: filterDates.startDate, endDate: filterDates.endDate })} />}
                >
                    {/* Header */}
                    <View className={`${isTablet ? 'flex-row items-center justify-between' : 'flex-col'} mb-6 gap-4`}>
                        <View>
                            <Text className="text-xl font-black tracking-tight uppercase text-slate-900">Arus KAS</Text>
                            <Text className="text-[11px] font-medium text-slate-400">Monitoring operasional harian.</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleOpenModal()} style={{ backgroundColor: primaryColor }} className={`${isTablet ? 'px-6 py-3' : 'w-full py-4'} flex-row items-center justify-center shadow-md rounded-xl active:scale-95`}>
                            <Plus size={18} color="white" strokeWidth={3} />
                            <Text className="ml-2 text-xs font-bold text-white uppercase">Transaksi Baru</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Stats */}
                    <View className={`${isTablet ? 'flex-row' : 'flex-col'} gap-3 mb-6`}>
                        <StatCard label="Saldo Bersih" value={formatCurrency(stats.balance)} icon={<Wallet size={20} color={primaryColor} />} isPrimary color={stats.balance >= 0 ? primaryColor : '#f43f5e'} />
                        <View className="flex-row flex-1 gap-3">
                            <StatCard label="Pemasukan" value={formatCurrency(stats.income)} icon={<ArrowUpCircle size={20} color="#10b981" />} color="#10b981" className="flex-1" />
                            <StatCard label="Pengeluaran" value={formatCurrency(stats.expense)} icon={<ArrowDownCircle size={20} color="#f43f5e" />} color="#f43f5e" className="flex-1" />
                        </View>
                    </View>

                    {/* --- FILTER SECTION (BRANCH & DATE) --- */}
                    <View className="p-4 mb-6 bg-white border shadow-sm border-slate-100 rounded-3xl">
                        <View className={`${isTablet ? 'flex-row items-center justify-between' : 'flex-col'} gap-4`}>
                            {user?.role === 'OWNER' && (
                                <View className={`${isTablet ? 'flex-1 mr-4' : 'w-full'}`}>
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Pilih Cabang</Text>
                                    <BranchSelector branches={branches} selectedId={selectedBranchId} showAllOption={true} onSelect={(id) => { setSelectedBranchId(id); fetchCashFlows({ branchId: id, startDate: filterDates.startDate, endDate: filterDates.endDate }); }} />
                                </View>
                            )}

                            <View className={`${isTablet ? 'flex-row' : 'flex-col'} gap-3 items-end`}>
                                <View className={`${isTablet ? 'w-40' : 'w-full'}`}>
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Mulai Dari</Text>
                                    {Platform.OS === 'web' ? (
                                        createElement('input', {
                                            type: 'date', value: filterDates.startDate,
                                            onChange: (e: any) => { const nd = { ...filterDates, startDate: e.target.value }; setFilterDates(nd); applyFilter(nd); },
                                            style: { width: '100%', height: 45, padding: '0 12px', borderRadius: 12, border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', fontSize: 12, fontWeight: '700', color: '#1E293B', outline: 'none' }
                                        })
                                    ) : (
                                        <TouchableOpacity onPress={() => setShowPicker({ visible: true, field: 'startDate' })} className="flex-row items-center justify-between p-3 border bg-slate-50 border-slate-100 rounded-xl">
                                            <Text className="text-[11px] font-bold text-slate-700">{format(new Date(filterDates.startDate), 'dd/MM/yyyy')}</Text>
                                            <CalendarIcon size={14} color={primaryColor} />
                                        </TouchableOpacity>
                                    )}
                                </View>

                                <View className={`${isTablet ? 'w-40' : 'w-full'}`}>
                                    <Text className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Sampai Dengan</Text>
                                    {Platform.OS === 'web' ? (
                                        createElement('input', {
                                            type: 'date', value: filterDates.endDate,
                                            onChange: (e: any) => { const nd = { ...filterDates, endDate: e.target.value }; setFilterDates(nd); applyFilter(nd); },
                                            style: { width: '100%', height: 45, padding: '0 12px', borderRadius: 12, border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', fontSize: 12, fontWeight: '700', color: '#1E293B', outline: 'none' }
                                        })
                                    ) : (
                                        <TouchableOpacity onPress={() => setShowPicker({ visible: true, field: 'endDate' })} className="flex-row items-center justify-between p-3 border bg-slate-50 border-slate-100 rounded-xl">
                                            <Text className="text-[11px] font-bold text-slate-700">{format(new Date(filterDates.endDate), 'dd/MM/yyyy')}</Text>
                                            <CalendarIcon size={14} color={primaryColor} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            </View>
                        </View>
                    </View>

                    {/* List */}
                    <View className="mb-10 overflow-hidden bg-white border shadow-sm rounded-3xl border-slate-100">
                        <View className="flex-row items-center justify-between px-6 py-4 border-b border-slate-50 bg-slate-50/50">
                            <Text className="font-black text-slate-400 text-[10px] uppercase tracking-widest">Daftar Transaksi</Text>
                            <PieChart size={16} color="#94a3b8" />
                        </View>
                        {isLoading && cashFlows.length === 0 ? (
                            <View className="items-center py-20"><ActivityIndicator size="small" color={primaryColor} /><Text className="mt-2 text-[10px] font-bold text-slate-400 uppercase">Menarik Data...</Text></View>
                        ) : (
                            <View>
                                {cashFlows.map((item, index) => (
                                    <TransactionItem key={item.id} item={item} isLast={index === cashFlows.length - 1} isAdmin={user?.role === 'OWNER'} onEdit={() => handleOpenModal(item)} onDelete={() => setConfirmDelete({ visible: true, id: item.id })} isTablet={isTablet} />
                                ))}
                                {cashFlows.length === 0 && <View className="items-center py-16"><Text className="text-[11px] italic font-bold text-slate-300 uppercase tracking-widest">Kas Kosong</Text></View>}
                            </View>
                        )}
                    </View>
                </ScrollView>
            </View>

            {/* Modal Input */}
            <Modal visible={modalVisible} animationType="fade" transparent statusBarTranslucent>
                <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} className="items-center justify-center flex-1 p-4 bg-black/60">
                    <View style={{ width: isTablet ? 500 : '100%', maxHeight: '90%' }} className="bg-white rounded-[32px] overflow-hidden shadow-2xl">
                        <View className="flex-row items-center justify-between px-6 py-5 border-b border-slate-100">
                            <View><Text className="text-lg italic font-black uppercase text-slate-900">{formData.id ? 'Edit Transaksi' : 'Catat Arus Kas'}</Text></View>
                            <TouchableOpacity onPress={() => setModalVisible(false)} className="p-2 rounded-full bg-slate-50"><X size={18} color="#64748b" /></TouchableOpacity>
                        </View>
                        <ScrollView className="p-6" showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                            <View className="flex-row gap-3 mb-6">
                                <TypeButton label="MASUK" active={formData.type === 'INCOME'} onPress={() => setFormData({ ...formData, type: 'INCOME' })} color="#10b981" icon={<TrendingUp size={18} color={formData.type === 'INCOME' ? 'white' : '#cbd5e1'} />} />
                                <TypeButton label="KELUAR" active={formData.type === 'EXPENSE'} onPress={() => setFormData({ ...formData, type: 'EXPENSE' })} color="#f43f5e" icon={<TrendingDown size={18} color={formData.type === 'EXPENSE' ? 'white' : '#cbd5e1'} />} />
                            </View>

                            <View className="mb-4">
                                <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nominal (Rp)</Text>
                                {Platform.OS === 'web' ? createElement('input', { type: 'number', placeholder: "0", value: formData.amount, onChange: (e: any) => setFormData({ ...formData, amount: e.target.value }), style: { width: '100%', height: 50, padding: '0 16px', borderRadius: 16, border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', fontSize: 14, fontWeight: '700', color: '#1E293B', outline: 'none' } }) : <MyInput label="" keyboardType="numeric" value={formData.amount} onChangeText={(v) => setFormData({ ...formData, amount: v })} primaryColor={primaryColor} />}
                            </View>

                            <View className="mb-4">
                                <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Kategori</Text>
                                {Platform.OS === 'web' ? createElement('input', { placeholder: "Sewa, Listrik, dll", value: formData.category, onChange: (e: any) => setFormData({ ...formData, category: e.target.value }), style: { width: '100%', height: 50, padding: '0 16px', borderRadius: 16, border: '1px solid #E2E8F0', backgroundColor: '#F8FAFC', fontSize: 13, fontWeight: '700', color: '#1E293B', outline: 'none' } }) : <MyInput label="" placeholder="Sewa, Listrik, dll" value={formData.category} onChangeText={(v) => setFormData({ ...formData, category: v })} primaryColor={primaryColor} />}
                            </View>

                            <MyInput label="Catatan" multiline numberOfLines={2} placeholder="..." value={formData.description} onChangeText={(v) => setFormData({ ...formData, description: v })} primaryColor={primaryColor} />

                            {user?.role === 'OWNER' && (
                                <View className="mb-6"><Text className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Alokasi Cabang</Text><View className="p-1 border bg-slate-50 rounded-xl border-slate-100"><BranchSelector branches={branches} selectedId={formData.branchId} onSelect={(id) => setFormData({ ...formData, branchId: id })} /></View></View>
                            )}

                            <View className="mb-6">
                                <Text className="text-[10px] font-black text-slate-400 uppercase mb-2 ml-1">Lampiran Nota</Text>
                                <View className="items-center justify-center p-6 border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50">
                                    {formData.receiptUrl ? (
                                        <View className="items-center">
                                            <Image source={{ uri: formData.receiptUrl.startsWith('blob') || formData.receiptUrl.startsWith('file') ? formData.receiptUrl : api.defaults.baseURL?.replace('/api', '') + formData.receiptUrl }} className="w-20 h-20 mb-3 rounded-xl" resizeMode="cover" />
                                            <View className="flex-row gap-x-6">
                                                <TouchableOpacity onPress={pickImage}><Text className="text-indigo-600 font-black text-[9px] uppercase tracking-widest">Ganti Galeri</Text></TouchableOpacity>
                                                <TouchableOpacity onPress={() => setShowCamera(true)}><Text className="text-indigo-600 font-black text-[9px] uppercase tracking-widest">Ganti Kamera</Text></TouchableOpacity>
                                            </View>
                                        </View>
                                    ) : (
                                        <View className="flex-row w-full justify-evenly">
                                            <TouchableOpacity onPress={pickImage} className="items-center"><UploadCloud size={28} color="#CBD5E1" /><Text className="mt-2 text-slate-400 font-black text-[9px] uppercase tracking-widest">Galeri</Text></TouchableOpacity>
                                            <TouchableOpacity onPress={() => setShowCamera(true)} className="items-center"><CameraIcon size={28} color="#CBD5E1" /><Text className="mt-2 text-slate-400 font-black text-[9px] uppercase tracking-widest">Kamera</Text></TouchableOpacity>
                                        </View>
                                    )}
                                </View>
                            </View>

                            <TouchableOpacity onPress={handleSave} disabled={isSubmitting} style={{ backgroundColor: primaryColor }} className="items-center w-full py-4 mb-8 shadow-lg rounded-xl shadow-indigo-200 active:scale-95">
                                {isSubmitting ? <ActivityIndicator color="white" size="small" /> : <Text className="text-sm font-black tracking-widest text-white uppercase">SIMPAN DATA KAS</Text>}
                            </TouchableOpacity>
                        </ScrollView>
                    </View>
                </KeyboardAvoidingView>
            </Modal>

            {/* Android/Mobile Native Pickers */}
            {showPicker.visible && (
                <DateTimePicker
                    value={new Date(filterDates[showPicker.field])}
                    mode="date"
                    display="default"
                    onChange={(e, d) => {
                        setShowPicker({ ...showPicker, visible: false });
                        if (d) {
                            const nd = { ...filterDates, [showPicker.field]: format(d, 'yyyy-MM-dd') };
                            setFilterDates(nd);
                            applyFilter(nd);
                        }
                    }}
                />
            )}

            <UniversalCamera visible={showCamera} onClose={() => setShowCamera(false)} onCaptured={(uri: string) => setFormData({ ...formData, receiptUrl: uri })} />
    </MainLayout>
);
}

/** --- SUB-COMPONENTS --- */

const StatCard = ({ label, value, icon, color, isPrimary, className }: any) => (
    <View className={`bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex-1 ${className}`}>
        <View className="flex-row items-center justify-between mb-2"><View className="p-2 rounded-lg bg-slate-50">{icon}</View><Text className="text-[9px] font-black text-slate-400 uppercase tracking-tighter">{label}</Text></View>
        <Text numberOfLines={1} className="text-lg font-black tracking-tighter" style={{ color: isPrimary ? '#1e293b' : color }}>{value}</Text>
    </View>
);

const TransactionItem = ({ item, isLast, isAdmin, onEdit, onDelete, isTablet }: any) => (
    <View className={`flex-row items-center justify-between px-5 py-3.5 ${!isLast ? 'border-b border-slate-50' : ''}`}>
        <View className="flex-row items-center flex-1 mr-4">
            <View className={`w-10 h-10 rounded-xl items-center justify-center ${item.type === 'INCOME' ? 'bg-emerald-50' : 'bg-rose-50'}`}>{item.type === 'INCOME' ? <TrendingUp size={18} color="#10b981" /> : <TrendingDown size={18} color="#f43f5e" />}</View>
            <View className="flex-1 ml-3">
                <View className="flex-row items-center"><Text className="mr-2 text-xs font-bold text-slate-800" numberOfLines={1}>{item.category}</Text>{item.receiptUrl && <Receipt size={10} color="#10b981" />}</View>
                <Text className="text-[9px] text-slate-400 font-bold uppercase">{format(new Date(item.date), 'dd MMM yy')} • {item.recorder?.fullName?.split(' ')[0]}</Text>
            </View>
        </View>
        <View className="items-end mr-4">
            <Text className={`font-black text-xs ${item.type === 'INCOME' ? 'text-emerald-600' : 'text-rose-600'}`}>{item.type === 'INCOME' ? '+' : '-'} {new Intl.NumberFormat('id-ID').format(item.amount)}</Text>
            <Text className="text-[8px] text-slate-300 font-bold uppercase">{item.branch?.name}</Text>
        </View>
        {isAdmin && (
            <View className="flex-row gap-1">
                <TouchableOpacity onPress={onEdit} className="p-2 border rounded-lg bg-slate-50 border-slate-100"><Edit3 size={12} color="#6366f1" /></TouchableOpacity>
                <TouchableOpacity onPress={onDelete} className="p-2 border rounded-lg bg-rose-50 border-rose-100"><Trash2 size={12} color="#f43f5e" /></TouchableOpacity>
            </View>
        )}
    </View>
);

const TypeButton = ({ label, active, onPress, color, icon }: any) => (
    <TouchableOpacity onPress={onPress} style={{ borderColor: active ? color : '#f1f5f9', backgroundColor: active ? color : 'white' }} className="items-center flex-1 py-3 border-2 rounded-xl">{icon}<Text className={`font-black mt-1 text-[9px] ${active ? 'text-white' : 'text-slate-400'}`}>{label}</Text></TouchableOpacity>
);