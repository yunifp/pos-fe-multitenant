import React, { useEffect, useState, useMemo, createElement } from 'react'; // Tambah createElement
import {
    View, Text, ScrollView, TouchableOpacity, Modal,
    ActivityIndicator, Image, Platform, useWindowDimensions, KeyboardAvoidingView, Alert, RefreshControl, TextInput
} from 'react-native';
import {
    Plus, Trash2, Edit3, Camera, Receipt, X,
    ShieldCheck, Calendar as CalIcon, TrendingDown,
    ChevronRight, Wallet, Image as ImageIcon, UploadCloud,
    CheckCircle2, AlertCircle, Eye, Layers, Clock, RefreshCw
} from 'lucide-react-native';
import { CameraView, useCameraPermissions } from 'expo-camera'; // Tambah expo-camera
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import MainLayout from '../components/MainLayout';
import MyInput from '../components/MyInput';
import ConfirmationModal from '../components/ConfirmationModal';
import { useExpenseStore } from '../stores/expenseStore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import moment from 'moment';
import 'moment/locale/id';
import api from '../api/api';

moment.locale('id');

// --- KOMPONEN KAMERA UNIVERSAL ---
const UniversalCamera = ({ visible, onClose, onCaptured }: any) => {
    const [permission, requestPermission] = useCameraPermissions();
    const [facing, setFacing] = useState<any>('back');
    const cameraRef = React.useRef<any>(null);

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

export default function ExpenseScreen() {
    const { width, height } = useWindowDimensions();

    const isDesktop = width >= 1024;
    const isTablet = width >= 768 && width < 1024;
    const numColumns = isDesktop ? 2 : 1;

    const {
        expenses, suggestions, isLoading, fetchExpenses, fetchSuggestions,
        addExpense, updateExpense, removeExpense
    }: any = useExpenseStore();

    // UI States
    const [showModal, setShowModal] = useState(false);
    const [showDetail, setShowDetail] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);
    const [showAlert, setShowAlert] = useState({ visible: false, title: '', message: '', type: 'success' });
    const [showCamera, setShowCamera] = useState(false); // State baru

    const [user, setUser] = useState<any>(null);
    const [isEdit, setIsEdit] = useState(false);
    const [selectedItem, setSelectedItem] = useState<any>(null);
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const [form, setForm] = useState({
        amount: '',
        category: 'BELANJA',
        description: '',
        date: moment().format('YYYY-MM-DD'),
        receiptUrl: ''
    });

    useEffect(() => {
        const init = async () => {
            const userData = await AsyncStorage.getItem('user');
            if (userData) {
                const parsed = JSON.parse(userData);
                setUser(parsed);
                fetchExpenses(parsed.branch.id);
                fetchSuggestions();
            }
        };
        init();
    }, []);

    const filteredSuggestions = useMemo(() => {
        if (!form.description || isEdit) return [];
        return suggestions.filter((s: any) =>
            s.keterangan.toLowerCase().includes(form.description.toLowerCase()) &&
            s.keterangan.toLowerCase() !== form.description.toLowerCase()
        ).slice(0, 5);
    }, [form.description, suggestions, isEdit]);

    const handleSelectSuggestion = (item: any) => {
        setForm({
            ...form,
            description: item.keterangan,
            amount: Number(item.nominal).toString()
        });
    };

    const stats = useMemo(() => {
        const today = moment().format('YYYY-MM-DD');
        const totalToday = expenses.filter((e: any) => moment(e.date).format('YYYY-MM-DD') === today).reduce((acc: number, curr: any) => acc + Number(curr.amount), 0);
        const totalMonth = expenses.filter((e: any) => moment(e.date).isSame(moment(), 'month')).reduce((acc: number, curr: any) => acc + Number(curr.amount), 0);
        return { totalToday, totalMonth, count: expenses.length };
    }, [expenses]);

    const triggerAlert = (title: string, message: string, type: 'success' | 'error' = 'success') => {
        setShowAlert({ visible: true, title, message, type });
        setTimeout(() => setShowAlert({ visible: false, title: '', message: '', type: 'success' }), 2000);
    };

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') return Alert.alert('Izin Ditolak', 'Butuh akses galeri.');
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
        });
        if (!result.canceled) setForm({ ...form, receiptUrl: result.assets[0].uri });
    };

    // --- LOGIKA KAMERA DISESUAIKAN ---
    const takePhoto = () => {
        setShowCamera(true);
    };

    const handleSubmit = async () => {
        if (!form.amount || Number(form.amount) <= 0) return Alert.alert("Error", "Nominal tidak valid");
        if (!form.description) return Alert.alert("Error", "Keterangan wajib diisi");

        setIsSaving(true);
        try {
            const payload = {
                ...form,
                branchId: user.branch.id,
                recordedBy: user.id,
                role: user.role
            };

            if (isEdit) {
                await updateExpense(selectedItem.id, payload);
                triggerAlert("Berhasil!", "Data belanja diperbarui");
            } else {
                await addExpense(payload);
                triggerAlert("Sukses!", "Belanja baru dicatat");
            }
            closeModal();
        } catch (e: any) {
            triggerAlert("Gagal", "Terjadi kesalahan sistem", 'error');
        } finally { setIsSaving(false); }
    };

    const handleDelete = async () => {
        try {
            // TAMBAHKAN user.role sebagai argumen ketiga
            // Pastikan urutannya sesuai dengan definisi fungsi di expenseStore Anda
            await removeExpense(selectedItem.id, user.branch.id, user.role);

            setShowConfirm(false);
            setShowDetail(false);
            triggerAlert("Terhapus", "Data telah dibersihkan");
        } catch (e: any) {
            // Tangkap pesan error dari backend jika ada (misal: "Manager hanya boleh menghapus...")
            const errorMsg = e.response?.data?.message || "Gagal menghapus";
            triggerAlert("Gagal", errorMsg, 'error');
        }
    };

    const closeModal = () => {
        setShowModal(false);
        setIsEdit(false);
        setSelectedItem(null);
        setForm({ amount: '', category: 'BELANJA', description: '', date: moment().format('YYYY-MM-DD'), receiptUrl: '' });
    };

    const canModify = (itemDate: string) => {
        if (user?.role === 'OWNER') return true;
        return user?.role === 'MANAGER' && moment(itemDate).isSame(moment(), 'day');
    };

    return (
        <MainLayout>
            <View className="flex-1 bg-slate-50">
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ padding: isDesktop ? 30 : 16, paddingBottom: 100 }}
                    refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => user && fetchExpenses(user.branch.id)} />}
                >
                    {/* Header, Stats, List tetap sama */}
                    <View className={`${width >= 768 ? 'flex-row items-center justify-between' : 'flex-col items-start'} mb-6 gap-y-4`}>
                        <View>
                            <Text className="text-xl font-black leading-none tracking-tight uppercase text-slate-900">Log Belanja</Text>
                            <View className="flex-row items-center mt-1.5 gap-2">
                                <View className="bg-indigo-600 px-1.5 py-0.5 rounded">
                                    <Text className="text-[7px] font-black text-white uppercase tracking-widest">{user?.role} ACCESS</Text>
                                </View>
                                <Text className="text-slate-400 font-bold text-[9px] uppercase tracking-widest">Finance Ops</Text>
                            </View>
                        </View>
                        <TouchableOpacity onPress={() => setShowModal(true)} className={`${width >= 768 ? 'px-6' : 'w-full'} py-3.5 bg-indigo-600 rounded-2xl flex-row items-center justify-center shadow-lg shadow-indigo-200 active:scale-95`}>
                            <Plus size={16} color="white" strokeWidth={4} />
                            <Text className="ml-2 text-[11px] font-black tracking-widest text-white uppercase">Catat Belanja</Text>
                        </TouchableOpacity>
                    </View>

                    <View className="flex-row flex-wrap mb-8 -mx-2">
                        <View className="w-full p-2 md:w-1/2">
                            <View className="bg-slate-950 p-5 rounded-[28px] shadow-sm h-24 justify-center relative overflow-hidden border border-slate-800">
                                <View className="absolute -right-4 -bottom-4 opacity-10 rotate-12"><Wallet size={80} color="white" /></View>
                                <View className="relative z-10">
                                    <Text className="text-slate-500 font-black text-[8px] uppercase tracking-[2px] mb-1">Hari Ini</Text>
                                    <Text className="text-2xl font-black tracking-tighter text-white">Rp {stats.totalToday.toLocaleString('id-ID')}</Text>
                                </View>
                            </View>
                        </View>
                        <View className="w-full p-2 md:w-1/2">
                            <View className="bg-white p-5 rounded-[28px] border border-slate-100 shadow-sm h-24 justify-center relative overflow-hidden">
                                <View className="absolute -right-4 -bottom-4 opacity-[0.03] -rotate-12"><TrendingDown size={80} color="#4F46E5" /></View>
                                <View className="relative z-10">
                                    <Text className="text-slate-400 font-black text-[8px] uppercase tracking-[2px] mb-1">Bulan Ini</Text>
                                    <Text className="text-2xl font-black tracking-tighter text-indigo-600">Rp {stats.totalMonth.toLocaleString('id-ID')}</Text>
                                </View>
                            </View>
                        </View>
                    </View>

                    <View className="flex-row items-center px-1 mb-4">
                        <Text className="text-[9px] font-black text-slate-400 uppercase tracking-[3px]">Riwayat Transaksi</Text>
                        <View className="h-[1px] flex-1 bg-slate-200 ml-4" />
                    </View>

                    {isLoading ? (
                        <ActivityIndicator color="#4F46E5" className="mt-10" />
                    ) : (
                        <View className="flex-row flex-wrap -mx-1.5">
                            {expenses.length > 0 ? expenses.map((item: any) => (
                                <View key={item.id} style={{ width: isDesktop ? '50%' : '100%' }} className="p-1.5">
                                    <TouchableOpacity activeOpacity={0.8} onPress={() => { setSelectedItem(item); setShowDetail(true); }} className="flex-row items-center p-4 bg-white border shadow-sm border-slate-100 rounded-2xl">
                                        <View className={`w-11 h-11 rounded-xl items-center justify-center ${item.receiptUrl ? 'bg-emerald-50' : 'bg-slate-50'}`}>
                                            <Receipt size={18} color={item.receiptUrl ? '#10B981' : '#64748B'} />
                                        </View>
                                        <View className="flex-1 ml-3">
                                            <Text className="text-[8px] font-black text-slate-400 uppercase tracking-tighter">{moment(item.date).format('DD MMM YYYY')}</Text>
                                            <Text className="text-sm font-black tracking-tight text-slate-900">Rp {Number(item.amount).toLocaleString('id-ID')}</Text>
                                            <Text className="text-[9px] text-slate-500 font-bold uppercase" numberOfLines={1}>{item.description}</Text>
                                        </View>
                                        <ChevronRight size={16} color="#CBD5E1" />
                                    </TouchableOpacity>
                                </View>
                            )) : (
                                <View className="items-center w-full py-20 opacity-20">
                                    <Layers size={48} color="#94A3B8" />
                                    <Text className="mt-2 text-[10px] font-black uppercase tracking-widest">Kosong</Text>
                                </View>
                            )}
                        </View>
                    )}
                </ScrollView>
            </View>

            {/* Modal Detail tetap */}
            <Modal visible={showDetail} transparent animationType="fade">
                <View className="justify-end flex-1 p-4 bg-black/70 md:items-center md:justify-center">
                    <TouchableOpacity onPress={() => setShowDetail(false)} className="absolute inset-0" />
                    <View style={{ width: width >= 768 ? 450 : '100%' }} className="bg-white rounded-[32px] p-6 shadow-2xl overflow-hidden">
                        <ScrollView showsVerticalScrollIndicator={false} className="max-h-[85vh]">
                            <View className="flex-row items-center justify-between mb-6">
                                <Text className="text-lg italic font-black uppercase text-slate-900">Rincian Belanja</Text>
                                <TouchableOpacity onPress={() => setShowDetail(false)} className="p-2 rounded-full bg-slate-50"><X size={18} color="#64748B" /></TouchableOpacity>
                            </View>
                            <View className="items-center p-6 mb-6 border bg-slate-950 rounded-3xl border-slate-800">
                                <Text className="text-slate-500 font-black text-[8px] uppercase tracking-[3px] mb-1">Total Nominal</Text>
                                <Text className="text-3xl font-black text-white">Rp {Number(selectedItem?.amount).toLocaleString('id-ID')}</Text>
                            </View>
                            <View className="p-4 mb-6 border bg-slate-50 rounded-2xl border-slate-100">
                                <DetailRow label="Tanggal" value={moment(selectedItem?.date).format('LL')} />
                                <DetailRow label="Keterangan" value={selectedItem?.description || '-'} />
                                <DetailRow label="Admin" value={selectedItem?.recorder?.fullName} last />
                            </View>
                            {selectedItem?.receiptUrl && (
                                <View className="mb-6">
                                    <Text className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">Bukti Lampiran</Text>
                                    <Image source={{ uri: api.defaults.baseURL?.replace('/api', '') + selectedItem.receiptUrl }} className="w-full h-48 rounded-2xl bg-slate-200" resizeMode="cover" />
                                </View>
                            )}
                            {canModify(selectedItem?.date) && (
                                <View className="flex-row gap-2">
                                    <TouchableOpacity
                                        onPress={() => {
                                            setForm({
                                                amount: selectedItem.amount.toString(),
                                                category: selectedItem.category,
                                                description: selectedItem.description,
                                                date: moment(selectedItem.date).format('YYYY-MM-DD'),
                                                receiptUrl: selectedItem.receiptUrl ? api.defaults.baseURL?.replace('/api', '') + selectedItem.receiptUrl : ''
                                            });
                                            setIsEdit(true); setShowDetail(false); setShowModal(true);
                                        }}
                                        className="flex-row items-center justify-center flex-1 py-4 bg-indigo-600 rounded-2xl active:scale-95"
                                    >
                                        <Edit3 size={14} color="white" /><Text className="ml-2 text-[10px] font-black text-white uppercase">Edit</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity onPress={() => setShowConfirm(true)} className="items-center justify-center px-5 py-4 bg-rose-500 rounded-2xl active:scale-95"><Trash2 size={16} color="white" /></TouchableOpacity>
                                </View>
                            )}
                        </ScrollView>
                    </View>
                </View>
            </Modal>

            {/* --- MODAL FORM DENGAN FOCUS FIX --- */}
            <Modal visible={showModal} transparent animationType="fade">
                <View className="justify-center flex-1 p-4 bg-black/80">
                    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                        <View style={{ width: width >= 768 ? 400 : '100%', alignSelf: 'center' }} className="bg-white rounded-[40px] p-6 shadow-2xl overflow-hidden">
                            <View className="flex-row items-center justify-between mb-6">
                                <Text className="text-lg font-black tracking-tighter uppercase text-slate-900">{isEdit ? 'Update' : 'Catat'} Belanja</Text>
                                <TouchableOpacity onPress={closeModal} className="p-2 rounded-full bg-slate-50"><X size={18} color="black" /></TouchableOpacity>
                            </View>

                            <ScrollView showsVerticalScrollIndicator={false} className="max-h-[65vh]" keyboardShouldPersistTaps="handled">
                                {/* --- INPUT KETERANGAN (WEB FIX) --- */}
                                <View className="relative z-50 mb-4">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Keterangan Belanja</Text>
                                    {Platform.OS === 'web' ? (
                                        createElement('input', {
                                            placeholder: "Ketik keterangan...",
                                            value: form.description,
                                            onChange: (e: any) => setForm({ ...form, description: e.target.value }),
                                            style: {
                                                width: '100%', height: 50, padding: '0 16px', borderRadius: 16, border: '1px solid #E2E8F0',
                                                backgroundColor: '#F8FAFC', fontSize: 13, fontWeight: '700', color: '#1E293B', outline: 'none'
                                            }
                                        })
                                    ) : (
                                        <MyInput label="" placeholder="Ketik keterangan..." value={form.description} onChangeText={(v: any) => setForm({ ...form, description: v })} />
                                    )}

                                    {filteredSuggestions.length > 0 && (
                                        <View className="absolute top-[75px] left-0 right-0 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                                            {filteredSuggestions.map((item: any) => (
                                                <TouchableOpacity key={item.id} onPress={() => handleSelectSuggestion(item)} className="flex-row items-center justify-between p-4 border-b border-slate-50 active:bg-slate-50">
                                                    <View className="flex-row items-center flex-1">
                                                        <Clock size={12} color="#94A3B8" />
                                                        <Text className="ml-2 text-xs font-bold uppercase text-slate-700" numberOfLines={1}>{item.keterangan}</Text>
                                                    </View>
                                                    <Text className="text-[9px] font-black text-indigo-600 ml-2">Rp {Number(item.nominal).toLocaleString('id-ID')}</Text>
                                                </TouchableOpacity>
                                            ))}
                                        </View>
                                    )}
                                </View>

                                {/* --- INPUT NOMINAL (WEB FIX) --- */}
                                <View className="mb-4">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Nominal (Rp)</Text>
                                    {Platform.OS === 'web' ? (
                                        createElement('input', {
                                            type: 'number',
                                            placeholder: "0",
                                            value: form.amount,
                                            onChange: (e: any) => setForm({ ...form, amount: e.target.value }),
                                            style: {
                                                width: '100%', height: 50, padding: '0 16px', borderRadius: 16, border: '1px solid #E2E8F0',
                                                backgroundColor: '#F8FAFC', fontSize: 13, fontWeight: '700', color: '#1E293B', outline: 'none'
                                            }
                                        })
                                    ) : (
                                        <MyInput label="" keyboardType="numeric" placeholder="0" value={form.amount} onChangeText={(v: any) => setForm({ ...form, amount: v })} />
                                    )}
                                </View>

                                <View className="mb-4">
                                    <Text className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Waktu Transaksi</Text>
                                    {Platform.OS === 'web' ? (
                                        createElement('input', {
                                            type: 'date',
                                            value: form.date,
                                            disabled: user?.role !== 'OWNER',
                                            onChange: (e: any) => setForm({ ...form, date: e.target.value }),
                                            style: {
                                                width: '100%', height: 50, padding: '0 16px', borderRadius: 16, border: '1px solid #E2E8F0',
                                                backgroundColor: '#F8FAFC', fontSize: 13, fontWeight: '700', color: '#1E293B', outline: 'none'
                                            }
                                        })
                                    ) : (
                                        <TouchableOpacity disabled={user?.role !== 'OWNER'} onPress={() => setShowDatePicker(true)} className="flex-row items-center justify-between p-4 border bg-slate-50 rounded-2xl border-slate-100">
                                            <Text className="text-xs font-bold text-slate-700">{moment(form.date).format('DD/MM/YYYY')}</Text>
                                            <CalIcon size={14} color="#6366F1" />
                                        </TouchableOpacity>
                                    )}
                                </View>

                                <View className="items-center justify-center p-6 mt-2 border-2 border-dashed border-slate-100 rounded-3xl bg-slate-50/50">
                                    {form.receiptUrl ? (
                                        <View className="items-center">
                                            <Image source={{ uri: form.receiptUrl }} className="w-16 h-16 mb-2 rounded-lg" resizeMode="cover" />
                                            <View className="flex-row mt-1 gap-x-6">
                                                <TouchableOpacity onPress={pickImage}><Text className="text-indigo-600 font-black text-[8px] uppercase tracking-widest">Galeri</Text></TouchableOpacity>
                                                <TouchableOpacity onPress={takePhoto}><Text className="text-indigo-600 font-black text-[8px] uppercase tracking-widest">Kamera</Text></TouchableOpacity>
                                            </View>
                                        </View>
                                    ) : (
                                        <View className="flex-row w-full justify-evenly">
                                            <TouchableOpacity onPress={pickImage} className="items-center">
                                                <UploadCloud size={24} color="#CBD5E1" />
                                                <Text className="mt-2 text-slate-400 font-black text-[8px] uppercase tracking-widest">Galeri</Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={takePhoto} className="items-center">
                                                <Camera size={24} color="#CBD5E1" />
                                                <Text className="mt-2 text-slate-400 font-black text-[8px] uppercase tracking-widest">Kamera</Text>
                                            </TouchableOpacity>
                                        </View>
                                    )}
                                </View>

                                <TouchableOpacity onPress={handleSubmit} disabled={isSaving} className="flex-row items-center justify-center py-4 mt-8 bg-indigo-600 shadow-lg rounded-2xl active:scale-95">
                                    {isSaving ? <ActivityIndicator color="white" size="small" /> : <Text className="font-black text-white uppercase tracking-widest text-[11px]">Simpan Data</Text>}
                                </TouchableOpacity>
                            </ScrollView>
                        </View>
                    </KeyboardAvoidingView>
                </View>
            </Modal>

            <UniversalCamera visible={showCamera} onClose={() => setShowCamera(false)} onCaptured={(uri: string) => setForm({ ...form, receiptUrl: uri })} />
            <ConfirmationModal visible={showConfirm} title="Hapus Data?" message="Data belanja ini akan hilang selamanya." isDanger onCancel={() => setShowConfirm(false)} onConfirm={handleDelete} confirmText="Hapus" />

            <Modal visible={showAlert.visible} transparent animationType="fade">
                <View className="items-center justify-center flex-1 bg-black/20">
                    <View className="flex-row items-center px-6 py-4 bg-white rounded-full shadow-xl">
                        <CheckCircle2 size={18} color="#10B981" />
                        <Text className="ml-2 text-xs font-black uppercase text-slate-800">{showAlert.title}</Text>
                    </View>
                </View>
            </Modal>

            {showDatePicker && (
                <DateTimePicker value={new Date(form.date)} mode="date" display="default" onChange={(e, d) => { setShowDatePicker(false); if (d) setForm({ ...form, date: moment(d).format('YYYY-MM-DD') }) }} />
            )}
        </MainLayout>
    );
}

function DetailRow({ label, value, last }: any) {
    return (
        <View className={`py-3 ${!last ? 'border-b border-slate-50' : ''} flex-row justify-between items-start`}>
            <Text className="text-[8px] font-black text-slate-400 uppercase tracking-widest w-20">{label}</Text>
            <Text className="flex-1 ml-2 text-[10px] font-bold text-right uppercase text-slate-700">{value}</Text>
        </View>
    );
}