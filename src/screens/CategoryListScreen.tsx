import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, useWindowDimensions, Platform } from 'react-native';
import { useCategoryStore } from '../stores/categoryStore';
import BranchSelector from '../components/BranchSelector';
import CategoryFormModal from '../components/CategoryFormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import { CustomToast } from '../components/CustomToast';
import MainLayout from '../components/MainLayout';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Plus, Edit, Trash2, Tag, FolderOpen, MapPin } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSettingStore } from '../stores/settingStore';

export default function CategoryListScreen() {
    const { settings } = useSettingStore();
    const { categories, branches, fetchCategories, fetchInitialData, createCategory, updateCategory, deleteCategory, isLoading } = useCategoryStore();

    // --- RESPONSIVE LOGIC ---
    const { width, height } = useWindowDimensions();
    const isDesktop = width >= 1024;
    const isTablet = width >= 600 && width < 1024; // Diperluas agar split screen lebih aman
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    const [user, setUser] = useState<any>(null);
    const [userRole, setUserRole] = useState('');
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);

    // UI States
    const [isModalVisible, setModalVisible] = useState(false);
    const [editingCategory, setEditingCategory] = useState<any>(null);
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });
    const [deleteModal, setDeleteModal] = useState({ visible: false, categoryId: 0 });

    // 1. INITIAL LOAD
    useEffect(() => {
        fetchInitialData();
        AsyncStorage.getItem('user').then(u => {
            if (u) {
                const parsedUser = JSON.parse(u);
                setUser(parsedUser);
                setUserRole(parsedUser.role);

                if (parsedUser.role !== 'OWNER') {
                    fetchCategories();
                }
            }
        });
    }, []);

    // 2. AUTO SELECT DEFAULT BRANCH
    useEffect(() => {
        if (user && userRole === 'OWNER' && branches.length > 0 && !selectedBranchId) {
            const defaultId = user.branch.id;
            setSelectedBranchId(defaultId);
            fetchCategories(defaultId);
        }
    }, [user, userRole, branches]);

    // 3. FETCH SAAT GANTI CABANG MANUAL
    const handleBranchChange = (id: string) => {
        setSelectedBranchId(id);
        fetchCategories(id);
    };

    // --- ACTIONS ---
    const handleOpenAdd = () => { setEditingCategory(null); setModalVisible(true); };
    const handleOpenEdit = (cat: any) => { setEditingCategory(cat); setModalVisible(true); };
    const confirmDelete = (id: number) => setDeleteModal({ visible: true, categoryId: id });

    const showToast = (msg: string, type: 'success' | 'error') => setToast({ visible: true, message: msg, type });

    const handleFormSubmit = async (data: any) => {
        try {
            if (data.id) {
                await updateCategory(data.id, data);
                showToast('Kategori diperbarui', 'success');
            } else {
                await createCategory(data);
                showToast('Kategori ditambahkan', 'success');
            }

            if (userRole === 'OWNER' && selectedBranchId) fetchCategories(selectedBranchId);
            else fetchCategories();

        } catch (error) {
            showToast('Terjadi kesalahan', 'error');
        }
    };

    const executeDelete = async () => {
        const id = deleteModal.categoryId;
        setDeleteModal({ visible: false, categoryId: 0 });
        try {
            await deleteCategory(id);
            showToast('Kategori dihapus', 'success');

            if (userRole === 'OWNER' && selectedBranchId) fetchCategories(selectedBranchId);
            else fetchCategories();
        }
        catch (e) {
            showToast('Gagal menghapus kategori', 'error');
        }
    };

    const renderItem = ({ item }: { item: any }) => {
        const itemWidth = 100 / numColumns;
        return (
            <View style={{ width: `${itemWidth}%`, padding: 6 }}>
                <View className="bg-white p-3 rounded-2xl flex-row shadow-sm border border-slate-100 items-center">
                    <View className="items-center justify-center w-11 h-11 mr-3 border border-orange-100 bg-orange-50 rounded-xl">
                        <Tag color="#F97316" size={18} />
                    </View>

                    <View className="justify-center flex-1 pr-2">
                        <Text className="text-sm font-black text-slate-800 leading-tight" numberOfLines={1}>{item.name}</Text>
                        <Text className="text-[9px] text-slate-400 mt-0.5 uppercase tracking-widest font-black">Aktif</Text>
                    </View>

                    <View className="flex-row gap-1.5">
                        <TouchableOpacity onPress={() => handleOpenEdit(item)} className="items-center justify-center border border-slate-200 w-8 h-8 bg-slate-50 rounded-lg active:bg-indigo-50">
                            <Edit size={14} color="#64748B" />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => confirmDelete(item.id)} className="items-center justify-center border border-red-100 w-8 h-8 bg-red-50 rounded-lg active:bg-red-100">
                            <Trash2 size={14} color="#EF4444" />
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        );
    };

    return (
        <MainLayout>
            <View className="relative flex-1 bg-gray-50">
                <CustomToast visible={toast.visible} message={toast.message} type={toast.type} onHide={() => setToast({ ...toast, visible: false })} />

                {/* --- RESPONSIVE HEADER COMPACT --- */}
                <View className="bg-white shadow-sm z-10 rounded-b-[30px] border-b border-slate-100">
                    <View className={`px-5 py-4 md:px-6 md:py-5 ${width >= 768 ? 'flex-row items-center justify-between' : 'flex-col'}`}>
                        <View className={width >= 768 ? 'flex-1' : 'mb-4'}>
                            <Text className="text-lg font-black tracking-tighter uppercase text-slate-900 leading-none">Kategori</Text>
                            <View className="flex-row items-center mt-1">
                                <Tag size={10} color="#F97316" />
                                <Text className="text-[9px] font-bold text-slate-400 uppercase tracking-widest ml-1.5">{categories.length} Grup Terdaftar</Text>
                            </View>
                        </View>

                        {/* SELECTOR AREA - Fix agar tidak terpotong di Tablet/Split Screen */}
                        <View className={`${width >= 768 ? 'flex-shrink-0 ml-4' : 'w-full'}`} style={width >= 768 ? { minWidth: 200, maxWidth: 300 } : {}}>
                            {userRole === 'OWNER' && branches.length > 0 ? (
                                <BranchSelector
                                    branches={branches}
                                    selectedId={selectedBranchId}
                                    onSelect={handleBranchChange}
                                />
                            ) : (
                                <View className="flex-row items-center self-start px-3 py-2 border bg-slate-50 rounded-xl border-slate-100">
                                    <MapPin size={12} color="#94A3B8" />
                                    <Text className="ml-2 text-[10px] font-black tracking-widest uppercase text-slate-500" numberOfLines={1}>
                                        {user?.branch?.name || 'Cabang Aktif'}
                                    </Text>
                                </View>
                            )}
                        </View>
                    </View>
                </View>

                {/* --- RESPONSIVE GRID LIST --- */}
                {isLoading ? (
                    <View className="items-center justify-center flex-1">
                        <ActivityIndicator size="large" color={settings.themePrimaryColor} />
                        <Text className="mt-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Memuat...</Text>
                    </View>
                ) : (
                    <FlatList
                        key={numColumns}
                        numColumns={numColumns}
                        data={categories}
                        renderItem={renderItem}
                        keyExtractor={item => item.id.toString()}
                        contentContainerStyle={{
                            padding: 8,
                            paddingBottom: 100,
                            maxWidth: 1200,
                            alignSelf: 'center',
                            width: '100%'
                        }}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View className="items-center justify-center mt-20 opacity-30">
                                <FolderOpen size={50} color="#CBD5E1" />
                                <Text className="mt-4 text-sm font-bold tracking-widest text-gray-400 uppercase">Katalog Kosong</Text>
                            </View>
                        }
                    />
                )}

                {/* --- FAB (Floating Action Button) --- */}
                <TouchableOpacity
                    onPress={handleOpenAdd}
                    activeOpacity={0.8}
                    className="absolute bottom-6 right-6 w-14 h-14 rounded-2xl justify-center items-center shadow-lg active:scale-95"
                    style={{
                        backgroundColor: settings.themePrimaryColor,
                        shadowColor: settings.themePrimaryColor,
                        // Menyesuaikan posisi jika di layar lebar agar tidak terlalu ke tepi
                        right: isDesktop ? (width - 1100) / 2 > 24 ? (width - 1100) / 2 : 24 : 24
                    }}
                >
                    <Plus color="white" size={28} strokeWidth={3} />
                </TouchableOpacity>

                <CategoryFormModal
                    visible={isModalVisible}
                    onClose={() => setModalVisible(false)}
                    onSubmit={handleFormSubmit}
                    initialData={editingCategory}
                    branches={branches}
                    userRole={userRole}
                />

                <ConfirmationModal
                    visible={deleteModal.visible}
                    title="Hapus Kategori?"
                    message="Yakin hapus? Produk dalam kategori ini akan menjadi 'Umum'."
                    confirmText="Hapus"
                    isDanger={true}
                    onConfirm={executeDelete}
                    onCancel={() => setDeleteModal({ visible: false, categoryId: 0 })}
                />
            </View>
        </MainLayout>
    );
}