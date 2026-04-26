import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, Image, useWindowDimensions, TextInput, Platform } from 'react-native';
import { useProductStore } from '../stores/productStore';
import { useCategoryStore } from '../stores/categoryStore';
import BranchSelector from '../components/BranchSelector';
import ProductDetailModal from '../components/ProductDetailModal';
import ProductFormModal from '../components/ProductFormModal';
import ConfirmationModal from '../components/ConfirmationModal';
import { CustomToast } from '../components/CustomToast';
import MainLayout from '../components/MainLayout';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Plus, Package, Search, Infinity as InfinityIcon, Box, X } from 'lucide-react-native';
import { useNavigation } from '@react-navigation/native';
import { useSettingStore } from '../stores/settingStore';
import api from '../api/api';

export default function ProductListScreen() {
    const navigation = useNavigation<any>();
    const { settings } = useSettingStore();
    const { width } = useWindowDimensions();

    // Dinamis Grid System
    const isDesktop = width >= 1024;
    const isTablet = width >= 768 && width < 1024;
    const numColumns = isDesktop ? 3 : isTablet ? 2 : 1;

    const { products, branches, fetchProducts, fetchInitialData, createProduct, updateProduct, deleteProduct, isLoading: productLoading } = useProductStore();
    const { categories, fetchCategories, isLoading: categoryLoading } = useCategoryStore();

    const [user, setUser] = useState<any>(null);
    const [userRole, setUserRole] = useState('');
    const [selectedBranchId, setSelectedBranchId] = useState<string | null>(null);
    const [isFormVisible, setFormVisible] = useState(false);
    const [isDetailVisible, setDetailVisible] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<any>(null);
    const [toast, setToast] = useState({ visible: false, message: '', type: 'success' as 'success' | 'error' });
    const [deleteModal, setDeleteModal] = useState({ visible: false, productId: 0 });
    const [searchQuery, setSearchQuery] = useState('');

    const isLoading = productLoading || categoryLoading;

    useEffect(() => {
        fetchInitialData();
        AsyncStorage.getItem('user').then(u => {
            if (u) {
                const parsedUser = JSON.parse(u);
                setUser(parsedUser);
                setUserRole(parsedUser.role);
                if (parsedUser.role === 'OWNER') {
                    fetchCategories();
                    const defaultBranch = parsedUser.branch?.id;
                    if (defaultBranch) {
                        setSelectedBranchId(defaultBranch);
                        fetchProducts(defaultBranch);
                    }
                } else {
                    fetchCategories(parsedUser.branchId);
                    fetchProducts(parsedUser.branchId);
                }
            }
        });
    }, []);

    useEffect(() => {
        if (userRole === 'OWNER' && branches.length > 0 && !selectedBranchId && user) {
            const firstBranch = branches[0].id;
            setSelectedBranchId(firstBranch);
            fetchProducts(firstBranch);
        }
    }, [userRole, branches, user]);

    const handleBranchChange = (branchId: string) => {
        setSelectedBranchId(branchId);
        fetchProducts(branchId);
    };

    const handleOpenAdd = () => { setSelectedProduct(null); setFormVisible(true); };
    const handleOpenDetail = (product: any) => { setSelectedProduct(product); setDetailVisible(true); };
    const showToast = (msg: string, type: 'success' | 'error') => setToast({ visible: true, message: msg, type });

    const handleFormSubmit = async (data: any) => {
        try {
            if (data.id) {
                await updateProduct(data.id, data);
                showToast('Produk diperbarui!', 'success');
            } else {
                await createProduct(data);
                showToast('Produk ditambahkan!', 'success');
            }
            fetchProducts(userRole === 'OWNER' ? (selectedBranchId as string) : (user?.branchId as string));
        } catch (error) {
            showToast('Gagal memproses data.', 'error');
            throw error;
        }
    };

    const executeDelete = async () => {
        const id = deleteModal.productId;
        setDeleteModal({ visible: false, productId: 0 });
        try {
            await deleteProduct(id);
            showToast('Produk dihapus', 'success');
            fetchProducts(userRole === 'OWNER' ? (selectedBranchId as string) : (user?.branchId as string));
        } catch (e) {
            showToast('Gagal menghapus', 'error');
        }
    };

    const filteredProducts = products.filter((p: any) =>
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.variants[0]?.sku && p.variants[0].sku.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const renderItem = ({ item }: { item: any }) => {
        const firstVariant = item.variants?.[0];
        const isUnlimited = !firstVariant || !firstVariant.manageStock;
        const stockQty = firstVariant?.stocks?.[0]?.quantity || 0;
        const imageUrl = item.image ? `${api.defaults.baseURL?.replace('/api', '')}${item.image}` : null;
        const itemWidth = 100 / numColumns;

        return (
            <View style={{ width: `${itemWidth}%`, padding: 6 }}>
                <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleOpenDetail(item)}
                    className="flex-row items-center p-3 bg-white border shadow-sm rounded-2xl border-slate-100"
                >
                    <View className="items-center justify-center mr-3 overflow-hidden border w-14 h-14 rounded-xl bg-slate-50 border-slate-100">
                        {imageUrl ? (
                            <Image source={{ uri: imageUrl }} className="w-full h-full" resizeMode="cover" />
                        ) : (
                            <Package color="#94A3B8" size={20} />
                        )}
                    </View>
                    <View className="justify-center flex-1 pr-1">
                        <Text className="text-[13px] font-black text-slate-800 leading-tight mb-0.5" numberOfLines={1}>{item.name}</Text>
                        <Text className="text-[8px] font-bold uppercase text-slate-400 tracking-widest mb-1">{item.category?.name || 'Umum'}</Text>
                        <View className="flex-row items-center">
                            {isUnlimited ? (
                                <View className="flex-row items-center bg-emerald-50 px-1.5 py-0.5 rounded-md">
                                    <InfinityIcon size={8} color="#10B981" />
                                    <Text className="text-[8px] text-emerald-600 font-bold ml-1 uppercase italic">Stok: Aman</Text>
                                </View>
                            ) : (
                                <View className={`px-1.5 py-0.5 rounded-md ${stockQty > 5 ? 'bg-slate-100' : 'bg-rose-50'}`}>
                                    <Text className={`text-[8px] font-bold uppercase ${stockQty > 5 ? 'text-slate-500' : 'text-rose-500'}`}>Stok: {stockQty}</Text>
                                </View>
                            )}
                            <Text className="ml-2 text-[10px] font-black text-indigo-600">
                                {settings.currencySymbol} {Number(firstVariant?.price || 0).toLocaleString()}
                            </Text>
                        </View>
                    </View>
                </TouchableOpacity>
            </View>
        );
    };

    return (
        <MainLayout>
            <View className="relative flex-1 bg-slate-50">
                <CustomToast visible={toast.visible} message={toast.message} type={toast.type} onHide={() => setToast({ ...toast, visible: false })} />

                {/* HEADER COMPACT & RESPONSIVE */}
                <View className="bg-white shadow-sm z-10 rounded-b-[30px] border-b border-slate-100">
                    <View className="p-4 md:p-6">
                        {/* Container Utama: Column di HP, Row di Tablet/Desktop */}
                        <View className={`${width >= 768 ? 'flex-row items-center justify-between' : 'flex-col'} gap-4`}>

                            {/* BAGIAN KIRI: JUDUL */}
                            <View className="flex-row items-center">
                                <View className="w-1 h-8 mr-3 bg-indigo-600 rounded-full" />
                                <View>
                                    <Text className="text-lg font-black tracking-tighter uppercase text-slate-900">Katalog Produk</Text>
                                    <View className="flex-row items-center mt-0.5">
                                        <Box size={10} color="#6366F1" />
                                        <Text className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest ml-1">{filteredProducts.length} Item</Text>
                                    </View>
                                </View>
                            </View>

                            {/* BAGIAN KANAN: SEARCH & SELECTOR (Fix Terpotong) */}
                            <View
                                className={`flex-row items-center gap-2 ${width >= 1024 ? 'flex-1 justify-end' : 'w-full'}`}
                                style={{ flexWrap: width < 600 ? 'wrap' : 'nowrap' }} // Wrap hanya jika layar sangat sempit (Split Screen)
                            >
                                {/* SEARCH INPUT */}
                                <View className="flex-1 min-w-[150px] flex-row items-center px-4 bg-slate-50 border border-slate-200 h-11 rounded-xl shadow-inner">
                                    <Search size={16} color="#94A3B8" />
                                    <TextInput
                                        placeholder="Cari..."
                                        placeholderTextColor="#94A3B8"
                                        className="flex-1 py-0 ml-2 text-xs font-semibold text-slate-700"
                                        value={searchQuery}
                                        onChangeText={setSearchQuery}
                                        style={Platform.OS === 'web' ? { outlineWidth: 0 } : { textAlignVertical: 'center' }}
                                    />
                                    {searchQuery !== '' && (
                                        <TouchableOpacity onPress={() => setSearchQuery('')}>
                                            <X size={14} color="#CBD5E1" />
                                        </TouchableOpacity>
                                    )}
                                </View>

                                {/* SELECTOR CABANG - Dioptimalkan agar tidak gepeng di Tablet */}
                                {userRole === 'OWNER' && (
                                    <View
                                        className="flex-shrink-0"
                                        style={{
                                            // Lebar dinamis: Desktop 220, Tablet 190, Mobile 140
                                            width: isDesktop ? 220 : isTablet ? 190 : 140,
                                            minWidth: 130
                                        }}
                                    >
                                        <BranchSelector
                                            branches={branches}
                                            selectedId={selectedBranchId}
                                            onSelect={handleBranchChange}
                                        />
                                    </View>
                                )}
                            </View>
                        </View>
                    </View>
                </View>

                {/* LIST AREA */}
                {isLoading ? (
                    <View className="items-center justify-center flex-1"><ActivityIndicator size="large" color="#4F46E5" /></View>
                ) : (
                    <FlatList
                        data={filteredProducts}
                        renderItem={renderItem}
                        keyExtractor={(item) => item.id.toString()}
                        numColumns={numColumns}
                        key={numColumns}
                        contentContainerStyle={{ padding: 8, paddingBottom: 100, maxWidth: 1200, alignSelf: 'center', width: '100%' }}
                        showsVerticalScrollIndicator={false}
                        ListEmptyComponent={
                            <View className="items-center justify-center mt-20 opacity-30">
                                <Package size={60} color="#94A3B8" />
                                <Text className="mt-4 text-xs font-black uppercase text-slate-400">{searchQuery ? 'Tidak ditemukan' : 'Katalog Kosong'}</Text>
                            </View>
                        }
                    />
                )}

                <TouchableOpacity onPress={handleOpenAdd} className="absolute items-center justify-center shadow-lg bottom-6 right-6 w-14 h-14 rounded-2xl active:scale-95" style={{ backgroundColor: settings.themePrimaryColor }}>
                    <Plus color="white" size={28} strokeWidth={3} />
                </TouchableOpacity>

                <ProductFormModal visible={isFormVisible} onClose={() => setFormVisible(false)} onSubmit={handleFormSubmit} initialData={selectedProduct} categories={categories} branches={branches} userRole={userRole} />
                <ProductDetailModal
                    visible={isDetailVisible}
                    product={selectedProduct}
                    onClose={() => setDetailVisible(false)}
                    onEdit={() => { setDetailVisible(false); setTimeout(() => setFormVisible(true), 300); }}
                    onDelete={(id: number) => { setDetailVisible(false); setDeleteModal({ visible: true, productId: id }); }}
                />
                <ConfirmationModal visible={deleteModal.visible} title="Hapus Produk?" message="Data stok produk ini akan dihapus permanen." confirmText="Hapus" isDanger={true} onConfirm={executeDelete} onCancel={() => setDeleteModal({ visible: false, productId: 0 })} />
            </View>
        </MainLayout>
    );
}