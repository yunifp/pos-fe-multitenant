import React, { useEffect, useState, useCallback, useMemo } from 'react';
import {
    View, Text, ScrollView, TouchableOpacity,
    ActivityIndicator, TextInput, Platform, Modal,
    KeyboardAvoidingView, useWindowDimensions, FlatList, RefreshControl,
    TouchableWithoutFeedback,
    Keyboard,
    Alert
} from 'react-native';
import MainLayout from '../components/MainLayout';
import { useMemberStore } from '../stores/memberStore';
import { useHRStore } from '../stores/hrStore';
import { useSettingStore } from '../stores/settingStore';
import BranchSelector from '../components/BranchSelector';
import {
    Search, UserPlus, Phone, Trash2, Edit3,
    Users, Store, X, Mail, User, MapPin, Award,
    Check
} from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import MyInput from '../components/MyInput';
import { CustomToast } from '../components/CustomToast';
import ConfirmationModal from '../components/ConfirmationModal';

export default function MemberScreen() {
    const { members, fetchMembers, isLoading, deleteMember, saveMember } = useMemberStore();
    const { branches, fetchBranches } = useHRStore();
    const { settings, fetchSettings } = useSettingStore();

    // --- RESPONSIVE LOGIC ---
    const { width: windowWidth, height: windowHeight } = useWindowDimensions();
    const isDesktop = windowWidth >= 1024;
    const isTablet = windowWidth >= 768 && windowWidth < 1024;
    const isMobile = windowWidth < 768;
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    const [user, setUser] = useState<any>(null);
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [isSearchFocused, setIsSearchFocused] = useState(false);

    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });
    const [modalVisible, setModalVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({ id: '', name: '', phone: '', email: '', branchId: '' });

    const [confirmDeleteVisible, setConfirmDeleteVisible] = useState(false);
    const [memberIdToDelete, setMemberIdToDelete] = useState<string | null>(null);

    useEffect(() => {
        const initScreen = async () => {
            try {
                const storedUser = await AsyncStorage.getItem('user');
                fetchSettings();
                if (storedUser) {
                    const parsed = JSON.parse(storedUser);
                    setUser(parsed);
                    const defaultId = parsed.branch?.id || parsed.branchId;
                    setSelectedBranchId(defaultId);
                    if (parsed.role === 'OWNER') {
                        await fetchBranches();
                    }
                    await fetchMembers(defaultId);
                }
            } catch (error) {
                console.error("Initialization Error:", error);
            }
        };
        initScreen();
    }, []);

    const showToast = (message: string, type: 'success' | 'error') => {
        setToast({ visible: true, message, type });
    };

    const handleOpenModal = (item?: any) => {
        if (item) {
            setFormData({
                id: item.id,
                name: item.name,
                phone: item.phone,
                email: item.email || '',
                branchId: item.branchId
            });
        } else {
            setFormData({
                id: '',
                name: '',
                phone: '',
                email: '',
                branchId: selectedBranchId || ''
            });
        }
        setModalVisible(true);
    };

    const handleSave = async () => {
        if (!formData.name || !formData.phone) {
            showToast("Nama dan Nomor HP wajib diisi", "error");
            return;
        }
        setIsSubmitting(true);
        try {
            await saveMember(formData);
            setModalVisible(false);
            fetchMembers(selectedBranchId, search);
            showToast("Data member berhasil disimpan", "success");
        } catch (error: any) {
            showToast(error.response?.data?.message || "Terjadi kesalahan", "error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleBranchChange = (id: string) => {
        setSelectedBranchId(id);
        fetchMembers(id, search);
    };

    const handleSearch = (text: string) => {
        setSearch(text);
        fetchMembers(selectedBranchId, text);
    };

    const handleDeleteTrigger = (id: string) => {
        setMemberIdToDelete(id);
        setConfirmDeleteVisible(true);
    };

    const onConfirmDelete = async () => {
        if (!memberIdToDelete) return;
        try {
            await deleteMember(memberIdToDelete);
            fetchMembers(selectedBranchId, search);
            showToast("Member berhasil dihapus", "success");
        } catch (e) {
            showToast("Tidak dapat menghapus member", "error");
        } finally {
            setConfirmDeleteVisible(false);
            setMemberIdToDelete(null);
        }
    };

    const primaryColor = settings.themePrimaryColor || '#4F46E5';

    // --- RENDER MEMBER ITEM (COMPACT CARD) ---
    const renderMemberItem = ({ item }: { item: any }) => {
        const itemWidth = 100 / numColumns;
        return (
            <View style={{ width: `${itemWidth}%`, padding: 6 }}>
                <View className="bg-white p-4 rounded-2xl flex-row shadow-sm border border-slate-100 items-center justify-between">
                    <View className="flex-row items-center flex-1 mr-3">
                        <View className="items-center justify-center w-11 h-11 bg-indigo-50 rounded-xl">
                            <User size={20} color={primaryColor} />
                        </View>
                        <View className="flex-1 ml-3">
                            <Text className="text-sm font-black text-slate-800" numberOfLines={1}>{item.name}</Text>
                            <View className="flex-row items-center mt-0.5">
                                <Phone size={10} color="#94A3B8" />
                                <Text className="ml-1 text-[10px] font-bold text-slate-400">{item.phone}</Text>
                            </View>
                        </View>
                    </View>

                    <View className="flex-row items-center gap-1.5">
                        <View className="items-end mr-2">
                            <Text className="text-xs font-black text-indigo-600">{item.points || 0}</Text>
                            <Text className="text-[7px] font-bold text-slate-300 uppercase tracking-tighter">Pts</Text>
                        </View>
                        <TouchableOpacity onPress={() => handleOpenModal(item)} className="p-2 bg-slate-50 border border-slate-100 rounded-lg active:bg-slate-200">
                            <Edit3 size={14} color="#64748B" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => handleDeleteTrigger(item.id)} className="p-2 bg-rose-50 border border-rose-100 rounded-lg active:bg-rose-100">
                            <Trash2 size={14} color="#EF4444" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    return (
        <MainLayout>
            <CustomToast visible={toast.visible} message={toast.message} type={toast.type} onHide={() => setToast({ ...toast, visible: false })} />
            <ConfirmationModal visible={confirmDeleteVisible} title="Hapus Member" message="Data yang dihapus tidak dapat dikembalikan." isDanger onConfirm={onConfirmDelete} onCancel={() => { setConfirmDeleteVisible(false); setMemberIdToDelete(null); }} />

            <View className="flex-1 bg-slate-50">
                {/* --- HEADER COMPACT --- */}
                <View className="bg-white shadow-sm z-10 rounded-b-[30px] border-b border-slate-100">
                    <View className="p-4 md:p-6">
                        <View className={`${windowWidth >= 768 ? 'flex-row items-center justify-between' : 'flex-col'} gap-4`}>
                            <View className="flex-row items-center">
                                <View className="w-1 h-8 bg-indigo-600 rounded-full mr-3" />
                                <View>
                                    <Text className="text-lg font-black tracking-tighter uppercase text-slate-900 leading-none">Database Member</Text>
                                    <View className="flex-row items-center mt-1">
                                        <Award size={10} color="#6366F1" />
                                        <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1">{members.length} Pelanggan Loyal</Text>
                                    </View>
                                </View>
                            </View>

                            <TouchableOpacity
                                onPress={() => handleOpenModal()}
                                className={`${isMobile ? 'w-full' : 'px-5'} h-11 bg-indigo-600 flex-row items-center justify-center rounded-xl shadow-md shadow-indigo-100 active:scale-95`}
                            >
                                <UserPlus size={16} color="white" />
                                <Text className="ml-2 text-xs font-black text-white uppercase">Tambah Member</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* --- FILTER & SEARCH BAR (NO-CUT) --- */}
                <View className="px-4 py-4 md:px-6">
                    <View className={`${windowWidth >= 768 ? 'flex-row items-center gap-3' : 'flex-col gap-3'}`}>
                        <View
                            className="flex-1 flex-row items-center px-4 bg-white border h-11 rounded-xl shadow-sm"
                            style={{ borderColor: isSearchFocused ? primaryColor : '#F1F5F9' }}
                        >
                            <Search size={16} color="#94A3B8" />
                            <TextInput
                                placeholder="Cari nama atau nomor HP..."
                                placeholderTextColor="#CBD5E1"
                                className="flex-1 ml-2 text-xs font-semibold text-slate-700 py-0"
                                value={search}
                                onChangeText={handleSearch}
                                onFocus={() => setIsSearchFocused(true)}
                                onBlur={() => setIsSearchFocused(false)}
                                style={Platform.OS === 'web' ? {} : { textAlignVertical: 'center' }}
                            />
                        </View>

                        {user?.role === 'OWNER' && (
                            <View style={{ width: windowWidth >= 768 ? 200 : '100%' }} className="flex-shrink-0">
                                <BranchSelector branches={branches || []} selectedId={selectedBranchId} onSelect={handleBranchChange} />
                            </View>
                        )}
                    </View>
                </View>

                {/* --- LIST DATA GRID --- */}
                {isLoading ? (
                    <View className="flex-1 justify-center items-center"><ActivityIndicator size="large" color={primaryColor} /></View>
                ) : (
                    <FlatList
                        key={numColumns}
                        numColumns={numColumns}
                        data={members}
                        renderItem={renderMemberItem}
                        keyExtractor={item => item.id.toString()}
                        contentContainerStyle={{ padding: 10, paddingBottom: 100, maxWidth: 1200, alignSelf: 'center', width: '100%' }}
                        showsVerticalScrollIndicator={false}
                        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => fetchMembers(selectedBranchId, search)} />}
                        ListEmptyComponent={
                            <View className="items-center mt-20 opacity-30">
                                <Users size={60} color="#CBD5E1" />
                                <Text className="mt-4 text-xs font-black uppercase text-slate-400">Member tidak ditemukan</Text>
                            </View>
                        }
                    />
                )}
            </View>

            {/* --- COMPACT RESPONSIVE FORM MODAL --- */}
            <Modal animationType="fade" transparent={true} visible={modalVisible} onRequestClose={() => setModalVisible(false)}>
                <View className="items-center justify-center flex-1 bg-black/60 backdrop-blur-sm p-4">
                    {/* Menggunakan TouchableWithoutFeedback agar keyboard menutup saat klik area luar */}
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                        <KeyboardAvoidingView
                            behavior={Platform.OS === "ios" ? "padding" : undefined}
                            style={{ width: windowWidth > 768 ? 500 : '100%', maxWidth: 550 }}
                        >
                            <View className="bg-white rounded-[28px] overflow-hidden shadow-2xl border border-slate-100">

                                {/* Compact Header */}
                                <View className="px-6 py-4 border-b border-slate-50 bg-slate-50/50 flex-row justify-between items-center">
                                    <View>
                                        <Text className="text-lg font-black text-slate-900 uppercase italic">
                                            {formData.id ? 'Edit' : 'Tambah'} Member
                                        </Text>
                                        <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-[1px]">
                                            Data Pelanggan Loyal
                                        </Text>
                                    </View>
                                    <TouchableOpacity
                                        onPress={() => setModalVisible(false)}
                                        className="p-1.5 bg-white border border-slate-100 rounded-full"
                                    >
                                        <X size={18} color="#64748B" />
                                    </TouchableOpacity>
                                </View>

                                {/* Form Body - Compact Padding */}
                                <ScrollView
                                    className="px-6 py-4"
                                    style={{ maxHeight: windowHeight * 0.6 }}
                                    showsVerticalScrollIndicator={false}
                                    keyboardShouldPersistTaps="handled"
                                >
                                    <View className="gap-y-1">
                                        <MyInput
                                            label="Nama Lengkap *"
                                            placeholder="Andi Surandi"
                                            value={formData.name}
                                            onChangeText={(text) => setFormData({ ...formData, name: text })}
                                            icon={<User size={16} color="#94A3B8" />}
                                            primaryColor={primaryColor}
                                        />

                                        <MyInput
                                            label="Nomor HP / WhatsApp *"
                                            placeholder="08xxxxxxxxxx"
                                            value={formData.phone}
                                            keyboardType="phone-pad"
                                            onChangeText={(text) => setFormData({ ...formData, phone: text.replace(/[^0-9]/g, '') })}
                                            icon={<Phone size={16} color="#94A3B8" />}
                                            primaryColor={primaryColor}
                                        />

                                        <MyInput
                                            label="Email (Opsional)"
                                            placeholder="member@email.com"
                                            value={formData.email}
                                            keyboardType="email-address"
                                            onChangeText={(text) => setFormData({ ...formData, email: text })}
                                            icon={<Mail size={16} color="#94A3B8" />}
                                            primaryColor={primaryColor}
                                            autoCapitalize="none"
                                        />

                                        {user?.role === 'OWNER' && (
                                            <View className="mt-2 mb-8">
                                                <Text className="mb-2 text-[9px] font-black text-slate-400 uppercase tracking-widest ml-1">
                                                    Penempatan Cabang
                                                </Text>
                                                <View className="p-1 border border-slate-100 bg-slate-50 rounded-xl">
                                                    <BranchSelector
                                                        branches={branches || []}
                                                        selectedId={formData.branchId}
                                                        onSelect={(id) => setFormData({ ...formData, branchId: id })}
                                                    />
                                                </View>
                                            </View>
                                        )}
                                    </View>
                                </ScrollView>

                                {/* Footer Actions - Compact Height */}
                                <View className="p-4 flex-row gap-3 bg-white border-t border-slate-50">
                                    <TouchableOpacity
                                        onPress={() => setModalVisible(false)}
                                        className="flex-1 h-11 rounded-xl bg-slate-50 items-center justify-center active:bg-slate-100 border border-slate-100"
                                    >
                                        <Text className="font-black text-slate-400 text-[10px] uppercase">Batal</Text>
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        onPress={() => {
                                            // Validasi Sebelum Simpan
                                            if (!formData.name.trim()) return Alert.alert("Validasi", "Nama lengkap wajib diisi.");
                                            if (!formData.phone || formData.phone.length < 10) return Alert.alert("Validasi", "Nomor HP minimal 10 digit.");
                                            if (formData.email && !formData.email.includes('@')) return Alert.alert("Validasi", "Format email tidak valid.");

                                            handleSave();
                                        }}
                                        disabled={isSubmitting}
                                        className="flex-[2] h-11 rounded-xl items-center justify-center shadow-lg active:scale-95"
                                        style={{
                                            backgroundColor: primaryColor,
                                            shadowColor: primaryColor,
                                            shadowOffset: { width: 0, height: 4 },
                                            shadowOpacity: 0.3,
                                            shadowRadius: 8
                                        }}
                                    >
                                        {isSubmitting ? (
                                            <ActivityIndicator color="white" size="small" />
                                        ) : (
                                            <View className="flex-row items-center">
                                                <Check size={16} color="white" />
                                                <Text className="text-white font-black uppercase text-[10px] tracking-[1px] ml-2">
                                                    Simpan Member
                                                </Text>
                                            </View>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </KeyboardAvoidingView>
                    </TouchableWithoutFeedback>
                </View>
            </Modal>
        </MainLayout>
    );
}