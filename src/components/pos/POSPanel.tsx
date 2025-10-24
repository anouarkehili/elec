import React, { useEffect, useMemo, useState } from 'react';
import { X, Plus, Minus, Search } from 'lucide-react';
import { useGym } from '../../contexts/GymContext';
import { useAuth } from '../../contexts/AuthContext';

type Product = { id: number; name: string; barcode: string; sale_price: number; purchase_price?: number; sku?: string };
type Item = { product_id: number; product_name: string; sku?: string; quantity: number; unit_price: number; discount?: number; total_price: number };

const POSPanel: React.FC = () => {
	const { gymId } = useGym();
	const auth = useAuth();

	// date/time handled by shared Header; POS panel does not keep its own clock

	const [products, setProducts] = useState<Product[]>([]);
	const [customers, setCustomers] = useState<any[]>([]);

	const [items, setItems] = useState<Item[]>([]);
	const [barcodeInput, setBarcodeInput] = useState('');
	const [productSearch, setProductSearch] = useState('');
	const [customerSearch, setCustomerSearch] = useState('');
	const [productModalOpen, setProductModalOpen] = useState(false);
	const [selectedCustomer, setSelectedCustomer] = useState<any | null>(null);
	const [discount, setDiscount] = useState<number>(0);
	const [isSingleSession, setIsSingleSession] = useState(false);
	const [singleSessionPrice, setSingleSessionPrice] = useState<number>(200);
	const [paidAmount, setPaidAmount] = useState<number>(0);
	const [isCredit, setIsCredit] = useState<boolean>(false);
	const [showCustomerForm, setShowCustomerForm] = useState(false);
	const [newCustomer, setNewCustomer] = useState({ name: '', phone: '', email: '', address: '' });

	const addProductByBarcode = (code: string) => {
		const p = products.find((x) => x.barcode === code || String(x.id) === code);
		if (!p) return;
		const existing = items.find((i) => i.product_id === p.id);
		if (existing) {
			updateItemQuantity(items.indexOf(existing), existing.quantity + 1);
			return;
		}
		const it: Item = { product_id: p.id, product_name: p.name, sku: p.sku, quantity: 1, unit_price: p.sale_price, discount: 0, total_price: p.sale_price };
		setItems((s) => [it, ...s]);
		setBarcodeInput('');
	};

	// Load products and customers from DB
	const loadProducts = async () => {
		try {
				const data = await window.electronAPI.query(`
					SELECT id, name, barcode, sale_price, purchase_price
					FROM products
					WHERE 1
					ORDER BY name
				`);
			setProducts(data || []);
		} catch (err) {
			console.error('loadProducts error', err);
		}
	};

	const loadCustomers = async () => {
		try {
			const data = await window.electronAPI.query(`
				SELECT id, name, phone
				FROM customers
				WHERE gym_id = ?
				ORDER BY name
			`, [gymId]);
			setCustomers(data || []);
		} catch (err) {
			console.error('loadCustomers error', err);
		}
	};

	useEffect(() => { loadProducts(); loadCustomers(); }, [gymId]);

	// Barcode scanner: buffer keys and add product on Enter
	useEffect(() => {
		let barcodeBuffer = '';
		let lastKeyTime = Date.now();

		const onKey = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement;
			if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
			const now = Date.now();
			if (now - lastKeyTime > 100) barcodeBuffer = '';
			lastKeyTime = now;
			if (e.key.length === 1) barcodeBuffer += e.key;
			if (e.key === 'Enter' && barcodeBuffer.length > 2) {
				e.preventDefault();
				const product = products.find(p => p.barcode === barcodeBuffer);
				if (product) addProductByBarcode(barcodeBuffer);
				barcodeBuffer = '';
			}
		};

		document.addEventListener('keypress', onKey);
		return () => document.removeEventListener('keypress', onKey);
	}, [products, items]);

	const updateItemQuantity = (index: number, qty: number) => {
		if (qty <= 0) return removeItem(index);
		setItems((prev) => {
			const copy = [...prev];
			const it = { ...copy[index] };
			it.quantity = qty;
			it.total_price = Math.round(it.unit_price * it.quantity - (it.discount || 0));
			copy[index] = it;
			return copy;
		});
	};

	const removeItem = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));

	const subtotal = useMemo(() => {
		if (isSingleSession) return singleSessionPrice;
		return items.reduce((s, it) => s + it.unit_price * it.quantity, 0);
	}, [items, isSingleSession, singleSessionPrice]);

	const total = useMemo(() => Math.max(0, subtotal - discount), [subtotal, discount]);

	const formatCurrency = (amount: number) => new Intl.NumberFormat('ar-DZ', { style: 'currency', currency: 'DZD', minimumFractionDigits: 0 }).format(amount);
	const formatNumber = (amount: number) => new Intl.NumberFormat('ar-DZ', { maximumFractionDigits: 0 }).format(amount);

	const filteredProducts = products.filter((p) => p.name.toLowerCase().includes(productSearch.toLowerCase()) || p.barcode.includes(productSearch));
	const filteredCustomers = customers.filter((c) => (c.name || '').toLowerCase().includes(customerSearch.toLowerCase()) || (c.phone || '').includes(customerSearch));

	const createCustomer = async () => {
		try {
			const res = await window.electronAPI.run(`
				INSERT INTO customers (name, phone, email, address, gym_id) VALUES (?, ?, ?, ?, ?)
			`, [newCustomer.name, newCustomer.phone, newCustomer.email, newCustomer.address, gymId]);
			const created = { id: res.lastInsertRowid, name: newCustomer.name, phone: newCustomer.phone };
			setCustomers(prev => [...prev, created]);
			setSelectedCustomer(created);
			setShowCustomerForm(false);
			setNewCustomer({ name: '', phone: '', email: '', address: '' });
		} catch (err) {
			console.error('createCustomer error', err);
			await window.electronAPI.showMessage({ title: 'خطأ', message: 'حدث خطأ في إضافة الزبون' });
		}
	};

	const resetForm = () => {
		setItems([]);
		setBarcodeInput('');
		setProductSearch('');
		setSelectedCustomer(null);
		setDiscount(0);
		setPaidAmount(0);
		setIsCredit(false);
		setIsSingleSession(false);
		setSingleSessionPrice(200);
		setShowCustomerForm(false);
		setNewCustomer({ name: '', phone: '', email: '', address: '' });
	};

	const handleSubmit = async () => {
		if (!isSingleSession && items.length === 0) {
			await window.electronAPI.showMessage({ title: 'تنبيه', message: 'يرجى إضافة منتج واحد على الأقل' });
			return;
		}

		if (isCredit && !selectedCustomer) {
			await window.electronAPI.showMessage({ title: 'تنبيه', message: 'يرجى اختيار زبون عند إنشاء فاتورة بيع بالدين' });
			return;
		}

		try {
			const invoiceNumber = `INV-${Date.now().toString().slice(-8)}-${Math.floor(Math.random()*1000).toString().padStart(3,'0')}`;
			const subtotalVal = subtotal;
			const totalVal = total;
			const nowIso = new Date().toISOString();

			let totalProfit = 0;
			if (!isSingleSession) {
				for (const it of items) {
					const pd = await window.electronAPI.query(`SELECT purchase_price FROM products WHERE id = ?`, [it.product_id]);
					if (pd.length > 0) {
						const purchase = pd[0].purchase_price || 0;
						const itemProfit = (it.total_price * (totalVal / (subtotalVal || 1))) - (it.quantity * purchase);
						totalProfit += itemProfit;
					}
				}
			}

			const invoiceRes = await window.electronAPI.run(`
				INSERT INTO invoices (invoice_number, customer_id, customer_name, customer_phone, subtotal, discount, total, profit, paid_amount, is_credit, is_single_session, gym_id, user_id, created_at)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			`, [invoiceNumber, selectedCustomer?.id || null, selectedCustomer?.name || '', selectedCustomer?.phone || '', subtotalVal, discount, totalVal, totalProfit, paidAmount, isCredit ? 1 : 0, isSingleSession ? 1 : 0, gymId, auth.user?.id || null, nowIso]);

			const invoiceId = invoiceRes.lastInsertRowid;

			if (!isSingleSession) {
				for (const it of items) {
					await window.electronAPI.run(`INSERT INTO invoice_items (invoice_id, product_id, quantity, unit_price, total_price) VALUES (?, ?, ?, ?, ?)`, [invoiceId, it.product_id, it.quantity, it.unit_price, it.total_price]);
					await window.electronAPI.run(`UPDATE products SET male_gym_quantity = male_gym_quantity - ? WHERE id = ?`, [it.quantity, it.product_id]);
				}
			}

			resetForm();
			await window.electronAPI.showMessage({ title: 'نجاح', message: 'تم إنشاء الفاتورة بنجاح' });
		} catch (err) {
			console.error('handleSubmit error', err);
			await window.electronAPI.showMessage({ title: 'خطأ', message: 'حدث خطأ في إنشاء الفاتورة' });
		}
	};

	return (
		<div className="min-h-[calc(100vh-72px)] w-full bg-transparent flex items-start">

		<div className="w-[98%] max-w-[1800px] mx-auto px-2 md:px-4">
			<div className="bg-white w-full rounded-none shadow-sm overflow-hidden border-t border-b border-gray-100 min-h-[calc(100vh-64px)] relative">
				{/* TOP: invoice details + total distributed horizontally */}
				<div className="flex flex-col md:flex-row items-center justify-between p-4 md:p-6 gap-4">
					<div className="w-full md:w-1/2 bg-white p-3 rounded-lg shadow-sm">
						<h3 className="text-sm text-gray-700 arabic-text mb-3">تفاصيل الفاتورة</h3>
						<div className="grid grid-cols-2 gap-y-2 text-sm text-gray-600">
							<div className="font-medium text-gray-800 arabic-text">رقم الفاتورة</div>
							<div className="text-right">#0001</div>
							<div className="font-medium text-gray-800 arabic-text">اسم الزبون</div>
							<div className="text-right">
								{selectedCustomer ? (
									<div className="flex items-center justify-end space-x-reverse space-x-2">
										<div className="text-sm font-semibold">{selectedCustomer.name}</div>
										<button onClick={() => setSelectedCustomer(null)} className="text-red-500 p-1"><X className="w-4 h-4" /></button>
									</div>
								) : (
									<div>
										<input type="text" value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} placeholder="ابحث عن زبون..." className="form-input-ar text-right" />
										{customerSearch && filteredCustomers.length > 0 && (
											<div className="mt-1 bg-white border rounded-lg max-h-40 overflow-y-auto text-right">
												{filteredCustomers.map(c => (
													<button key={c.id} onClick={() => { setSelectedCustomer(c); setCustomerSearch(''); }} className="w-full p-2 hover:bg-gray-50 text-right">{c.name} — {c.phone}</button>
												))}
											</div>
										)}
									</div>
								)}
							</div>
							<div className="font-medium text-gray-800 arabic-text">عدد العناصر</div>
							<div className="text-right">{items.length}</div>
							<div className="font-medium text-gray-800 arabic-text">الخصم</div>
							<div className="text-right">{discount > 0 ? formatCurrency(discount) : '-'}</div>
						</div>
					</div>

					<div className="w-full md:w-1/2 flex items-center justify-end">
						<div className="text-right">
							<div className="text-sm text-gray-500 mb-1 arabic-text">المبلغ النهائي</div>
							<div className="text-4xl sm:text-5xl md:text-6xl font-extrabold text-gray-800 tracking-tight" style={{ fontFamily: '"Digital-7", monospace' }}>{formatNumber(total)}</div>
						</div>
					</div>
				</div>

					<div className="p-4 md:p-6">
						<div className="mb-6 overflow-x-auto px-0">
							<table className="w-full bg-white divide-y divide-gray-100">
								<thead className="bg-gray-50">
									<tr>
										<th className="px-6 py-4 text-right text-sm font-semibold text-gray-700">التعيين</th>
										<th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">الكمية</th>
										<th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">السعر</th>
										<th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">الخصم</th>
										<th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">السعر الإجمالي</th>
										<th className="px-6 py-4 text-center text-sm font-semibold text-gray-700">حذف</th>
									</tr>
								</thead>
								<tbody className="bg-white divide-y divide-gray-100">
									{items.length === 0 ? (
										<tr>
											<td colSpan={6} className="py-10 text-center text-gray-400">لا توجد عناصر - امسح باركود لإضافة منتجات</td>
										</tr>
									) : (
										items.map((item, index) => (
											<tr key={`${item.product_id}-${index}`} className="hover:bg-gray-50 transition-colors">
												<td className="px-6 py-4 text-right align-top">
													<div className="font-medium text-gray-800 arabic-text">{item.product_name}</div>
													<div className="text-xs text-gray-400">{item.sku || ''}</div>
												</td>
												<td className="px-6 py-4 text-center align-middle">
													<div className="inline-flex items-center">
														<button onClick={() => updateItemQuantity(index, item.quantity - 1)} className="p-1 text-blue-500 hover:bg-blue-50 rounded"><Minus className="w-4 h-4" /></button>
														<span className="px-3 text-base font-semibold">{item.quantity}</span>
														<button onClick={() => updateItemQuantity(index, item.quantity + 1)} className="p-1 text-blue-500 hover:bg-blue-50 rounded"><Plus className="w-4 h-4" /></button>
													</div>
												</td>
												<td className="px-6 py-4 text-center align-middle">{formatCurrency(item.unit_price)}</td>
												<td className="px-6 py-4 text-center align-middle">{item.discount ? formatCurrency(item.discount) : '-'}</td>
												<td className="px-6 py-4 text-center align-middle font-bold text-gray-800">{formatCurrency(item.total_price)}</td>
												<td className="px-6 py-4 text-center align-middle"><button onClick={() => removeItem(index)} className="p-2 rounded-full text-blue-500 hover:bg-blue-50"><X className="w-4 h-4" /></button></td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>

							{/* Controls row: barcode + actions */}
							<div className="mt-4 w-full flex flex-col md:flex-row items-center gap-3 justify-between">
								<div className="flex items-center gap-3 md:flex-1">
									<input id="barcode-input" type="text" value={barcodeInput} onChange={(e) => setBarcodeInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addProductByBarcode(barcodeInput); }} className="form-input-ar text-center text-lg font-mono w-64 md:w-full" placeholder="امسح الباركود ..." />
									<button onClick={() => setProductModalOpen(true)} className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg shadow-sm">إضافة منتج</button>
								</div>
								<div className="flex items-center gap-3 mt-2 md:mt-0 md:ml-4">
									<label className="flex items-center">
										<input type="checkbox" checked={isSingleSession} onChange={(e) => setIsSingleSession(e.target.checked)} className="ml-2" />
										<span className="arabic-text">حصة (غير مشترك)</span>
									</label>
									{isSingleSession && (
										<input type="number" value={singleSessionPrice} onChange={(e) => setSingleSessionPrice(parseFloat(e.target.value) || 0)} className="form-input-ar w-32" min={0} />
									)}
								</div>
								<div className="flex gap-3 md:gap-4 md:flex-1 justify-end w-full">
									<button onClick={() => { setItems([]); setDiscount(0); setSelectedCustomer(null); }} className="px-4 py-2 border rounded-lg text-gray-700">مسح الكل</button>
									<button onClick={() => { /* TODO: NFC pay */ }} className="px-4 py-2 bg-blue-600 text-white rounded-lg">إتمام ودفع بالبطاقة</button>
									<button onClick={() => handleSubmit()} disabled={!isSingleSession && items.length === 0} className="px-4 py-2 bg-gradient-to-r from-green-500 to-blue-600 text-white rounded-lg font-bold disabled:opacity-50">إتمام الفاتورة</button>
								</div>
							</div>
					</div>

					{productModalOpen && (
						<div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
							<div className="bg-white rounded-lg p-6 w-96 max-h-96 flex flex-col">
								<div className="flex items-center justify-between mb-4">
									<h3 className="text-lg font-bold arabic-text">اختيار المنتجات</h3>
									<button onClick={() => setProductModalOpen(false)} className="p-2 hover:bg-gray-100 rounded-lg"><X className="w-5 h-5" /></button>
								</div>

								<div className="relative mb-4">
									<div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-400"><Search className="w-5 h-5" /></div>
									<input type="text" value={productSearch} onChange={(e) => setProductSearch(e.target.value)} className="form-input-ar pr-10" placeholder="البحث عن منتج..." autoFocus />
								</div>

								<div className="flex-1 overflow-y-auto space-y-2">
									{filteredProducts.length > 0 ? (
										filteredProducts.map(p => (
											<button key={p.id} onClick={() => { addProductByBarcode(p.barcode); setProductModalOpen(false); }} className="w-full flex items-center justify-between p-3 bg-gray-50 hover:bg-blue-50 rounded-lg transition-colors text-right">
												<div className="flex-1">
													<div className="font-medium arabic-text">{p.name}</div>
													<div className="text-sm text-gray-600">{formatCurrency(p.sale_price)}</div>
												</div>
												<div className="text-blue-600 font-bold">+</div>
											</button>
										))
									) : (
										<div className="text-center py-4 text-gray-500 arabic-text">لا توجد منتجات مطابقة.</div>
									)}
								</div>
							</div>
						</div>
					)}

					{showCustomerForm && (
						<div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
							<div className="bg-white rounded-lg p-6 w-96">
								<h3 className="text-lg font-bold mb-4 arabic-text">إضافة عميل جديد</h3>
								<div className="space-y-3">
									<div>
										<label className="form-label-ar arabic-text">الاسم *</label>
										<input type="text" value={newCustomer.name} onChange={(e) => setNewCustomer({ ...newCustomer, name: e.target.value })} className="form-input-ar" required />
									</div>
									<div>
										<label className="form-label-ar arabic-text">الهاتف *</label>
										<input type="tel" value={newCustomer.phone} onChange={(e) => setNewCustomer({ ...newCustomer, phone: e.target.value })} className="form-input-ar" required />
									</div>
									<div>
										<label className="form-label-ar arabic-text">البريد الإلكتروني</label>
										<input type="email" value={newCustomer.email} onChange={(e) => setNewCustomer({ ...newCustomer, email: e.target.value })} className="form-input-ar" />
									</div>
									<div>
										<label className="form-label-ar arabic-text">العنوان</label>
										<textarea value={newCustomer.address} onChange={(e) => setNewCustomer({ ...newCustomer, address: e.target.value })} className="form-input-ar" rows={2} />
									</div>
								</div>
								<div className="flex space-x-reverse space-x-3 mt-6">
									<button onClick={() => setShowCustomerForm(false)} className="btn-secondary-ar arabic-text flex-1">إلغاء</button>
									<button onClick={createCustomer} disabled={!newCustomer.name || !newCustomer.phone} className="btn-primary-ar arabic-text flex-1 disabled:opacity-50">إضافة</button>
								</div>
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
};

export default POSPanel;
