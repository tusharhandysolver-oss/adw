# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: orders.spec.ts >> creates an order through the core orders flow with mocked auth and API responses
- Location: tests\e2e\orders.spec.ts:4:1

# Error details

```
Test timeout of 30000ms exceeded.
```

```
Error: locator.click: Test timeout of 30000ms exceeded.
Call log:
  - waiting for getByText('Aisha Khan').first()
    - locator resolved to <span class="text-xs text-gray-500 mt-0.5 flex items-center gap-1">Aisha Khan • 9000000001</span>
  - attempting click action
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"></div> intercepts pointer events
  - retrying click action
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <button aria-label="Save complete order" class="w-full py-3.5 rounded-2xl font-bold transition-all shadow-lg bg-brand-orange text-white hover:bg-brand-orange-hover active:scale-[0.98]">Save / Update Complete Order</button> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
  - retrying click action
    - waiting 20ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <span class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Services</span> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
  2 × retrying click action
      - waiting 100ms
      - waiting for element to be visible, enabled and stable
      - element is visible, enabled and stable
      - scrolling into view if needed
      - done scrolling
      - <div class="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"></div> intercepts pointer events
  11 × retrying click action
       - waiting 500ms
       - waiting for element to be visible, enabled and stable
       - element is visible, enabled and stable
       - scrolling into view if needed
       - done scrolling
       - <button aria-label="Save complete order" class="w-full py-3.5 rounded-2xl font-bold transition-all shadow-lg bg-brand-orange text-white hover:bg-brand-orange-hover active:scale-[0.98]">Save / Update Complete Order</button> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
     - retrying click action
       - waiting 500ms
       - waiting for element to be visible, enabled and stable
       - element is visible, enabled and stable
       - scrolling into view if needed
       - done scrolling
       - <span class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Services</span> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
     - retrying click action
       - waiting 500ms
       - waiting for element to be visible, enabled and stable
       - element is visible, enabled and stable
       - scrolling into view if needed
       - done scrolling
       - <div class="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"></div> intercepts pointer events
     - retrying click action
       - waiting 500ms
       - waiting for element to be visible, enabled and stable
       - element is visible, enabled and stable
       - scrolling into view if needed
       - done scrolling
       - <div class="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"></div> intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <button aria-label="Save complete order" class="w-full py-3.5 rounded-2xl font-bold transition-all shadow-lg bg-brand-orange text-white hover:bg-brand-orange-hover active:scale-[0.98]">Save / Update Complete Order</button> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <span class="text-[10px] font-bold text-gray-400 uppercase tracking-widest">Total Services</span> from <div class="fixed inset-y-0 right-0 w-full max-w-4xl bg-gray-50 shadow-2xl z-50 flex flex-col border-l border-gray-200">…</div> subtree intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable
    - element is visible, enabled and stable
    - scrolling into view if needed
    - done scrolling
    - <div class="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40"></div> intercepts pointer events
  - retrying click action
    - waiting 500ms
    - waiting for element to be visible, enabled and stable

```

# Page snapshot

```yaml
- generic [ref=e3]:
  - complementary [ref=e4]:
    - generic [ref=e5]:
      - generic [ref=e6]: A
      - button [ref=e7]:
        - img [ref=e8]
    - generic [ref=e10]:
      - button "Dashboard" [ref=e11]:
        - img [ref=e12]
      - button "Orders" [ref=e17]:
        - img [ref=e18]
      - button "All Orders" [ref=e22]:
        - img [ref=e23]
      - button "Payments" [ref=e26]:
        - img [ref=e27]
      - button "Clients" [ref=e30]:
        - img [ref=e31]
      - button "Items" [ref=e36]:
        - img [ref=e37]
      - button "Shop Emerald" [ref=e41]:
        - img [ref=e42]
    - button [ref=e47]:
      - img [ref=e48]
  - generic [ref=e51]:
    - banner [ref=e52]:
      - heading "Orders" [level=1] [ref=e54]
      - generic [ref=e55]:
        - generic [ref=e56]:
          - img [ref=e57]
          - textbox "Global search..." [ref=e60]
        - generic [ref=e61]:
          - button [ref=e63]:
            - img [ref=e64]
          - button "T tester@example" [ref=e68]:
            - generic [ref=e69]: T
            - generic [ref=e70]: tester@example
    - main [ref=e71]:
      - generic [ref=e72]:
        - generic [ref=e73]:
          - img [ref=e75]
          - generic [ref=e78]:
            - paragraph [ref=e79]: Total Billed
            - paragraph [ref=e80]: ₹5,200
        - generic [ref=e81]:
          - img [ref=e83]
          - generic [ref=e85]:
            - paragraph [ref=e86]: Pending Balance
            - paragraph [ref=e87]: ₹3,400
        - generic [ref=e88]:
          - img [ref=e90]
          - generic [ref=e93]:
            - paragraph [ref=e94]: Total Advance
            - paragraph [ref=e95]: ₹1,800
      - generic [ref=e96]:
        - generic [ref=e97]:
          - generic [ref=e98]:
            - generic [ref=e99]:
              - button "New 1" [ref=e100]:
                - generic [ref=e101]: New
                - generic [ref=e102]: "1"
              - button "In Progress 1" [ref=e103]:
                - generic [ref=e104]: In Progress
                - generic [ref=e105]: "1"
              - button "Completed 0" [ref=e106]:
                - generic [ref=e107]: Completed
                - generic [ref=e108]: "0"
            - generic [ref=e109]:
              - generic [ref=e110]:
                - img [ref=e111]
                - textbox "Filter from date" [ref=e113]
              - generic [ref=e114]: —
              - generic [ref=e115]:
                - img [ref=e116]
                - textbox "Filter to date" [ref=e118]
          - generic [ref=e119]:
            - button "All" [ref=e120]
            - button "Today" [ref=e121]
            - button "Yesterday" [ref=e122]
            - button "This Week" [ref=e123]
            - button "Last Week" [ref=e124]
            - button "This Month" [ref=e125]
            - button "Last Month" [ref=e126]
          - generic [ref=e127]:
            - img [ref=e128]
            - textbox "Search orders" [ref=e131]:
              - /placeholder: Search by Order ID, client, or phone...
        - generic [ref=e133]:
          - generic [ref=e134]:
            - generic [ref=e135]:
              - heading "Orders" [level=2] [ref=e136]
              - paragraph [ref=e137]: Create and update orders with a full form.
            - button "Create new order" [ref=e138]:
              - img [ref=e139]
              - text: New Order
          - table [ref=e140]:
            - rowgroup [ref=e141]:
              - row "Order Details Shop Client Status Due Date Design Value Ledger Actions" [ref=e142]:
                - columnheader "Order Details" [ref=e143]
                - columnheader "Shop" [ref=e144]
                - columnheader "Client" [ref=e145]
                - columnheader "Status" [ref=e146]
                - columnheader "Due Date" [ref=e147]
                - columnheader "Design Value" [ref=e148]
                - columnheader "Ledger" [ref=e149]
                - columnheader "Actions" [ref=e150]
              - row "Amount Advance Balance" [ref=e151]:
                - columnheader "Amount" [ref=e152]
                - columnheader "Advance" [ref=e153]
                - columnheader "Balance" [ref=e154]
            - rowgroup [ref=e155]:
              - 'row "Order #501 Apr 15, 2026 Shop 1 Bright Ads Aisha Khan • 9000000001 New Apr 20, 2026 250.00 ₹1,200 ₹300 ₹900 Generate invoice for order 501 Edit order 501" [ref=e156]':
                - 'cell "Order #501 Apr 15, 2026" [ref=e157]':
                  - generic [ref=e158]:
                    - generic [ref=e159]: "Order #501"
                    - generic [ref=e160]:
                      - img [ref=e161]
                      - text: Apr 15, 2026
                - cell "Shop 1" [ref=e163]:
                  - generic [ref=e164]: Shop 1
                - cell "Bright Ads Aisha Khan • 9000000001" [ref=e165]:
                  - generic [ref=e166]:
                    - img [ref=e168]
                    - generic [ref=e171]:
                      - generic [ref=e172]: Bright Ads
                      - generic [ref=e173]: Aisha Khan • 9000000001
                - cell "New" [ref=e174]:
                  - generic [ref=e175]: New
                - cell "Apr 20, 2026" [ref=e176]
                - cell "250.00" [ref=e177]
                - cell "₹1,200" [ref=e178]
                - cell "₹300" [ref=e179]
                - cell "₹900" [ref=e180]:
                  - generic [ref=e181]: ₹900
                - cell "Generate invoice for order 501 Edit order 501" [ref=e182]:
                  - generic [ref=e183]:
                    - button "Generate invoice for order 501" [ref=e184]:
                      - img [ref=e185]
                    - button "Edit order 501" [ref=e188]:
                      - img [ref=e189]
              - 'row "Order #502 Mar 1, 2026 Shop 1 Metro Prints Rahul Das • 9000000002 In Progress Mar 9, 2026 800.00 ₹4,000 ₹1,500 ₹2,500 Generate invoice for order 502 Edit order 502" [ref=e191]':
                - 'cell "Order #502 Mar 1, 2026" [ref=e192]':
                  - generic [ref=e193]:
                    - generic [ref=e194]: "Order #502"
                    - generic [ref=e195]:
                      - img [ref=e196]
                      - text: Mar 1, 2026
                - cell "Shop 1" [ref=e198]:
                  - generic [ref=e199]: Shop 1
                - cell "Metro Prints Rahul Das • 9000000002" [ref=e200]:
                  - generic [ref=e201]:
                    - img [ref=e203]
                    - generic [ref=e206]:
                      - generic [ref=e207]: Metro Prints
                      - generic [ref=e208]: Rahul Das • 9000000002
                - cell "In Progress" [ref=e209]:
                  - generic [ref=e210]: In Progress
                - cell "Mar 9, 2026" [ref=e211]
                - cell "800.00" [ref=e212]
                - cell "₹4,000" [ref=e213]
                - cell "₹1,500" [ref=e214]
                - cell "₹2,500" [ref=e215]:
                  - generic [ref=e216]: ₹2,500
                - cell "Generate invoice for order 502 Edit order 502" [ref=e217]:
                  - generic [ref=e218]:
                    - button "Generate invoice for order 502" [ref=e219]:
                      - img [ref=e220]
                    - button "Edit order 502" [ref=e223]:
                      - img [ref=e224]
  - generic [ref=e228]:
    - generic [ref=e229]:
      - generic [ref=e230]:
        - heading "New Order" [level=2] [ref=e231]
        - paragraph [ref=e232]: Client, services and payments
      - button [ref=e233]:
        - img [ref=e234]
    - generic [ref=e237]:
      - generic [ref=e238]:
        - generic [ref=e239]:
          - heading "Order Details" [level=3] [ref=e240]
          - paragraph [ref=e241]: Basic order information and client details.
        - generic [ref=e243]:
          - generic [ref=e244]:
            - generic [ref=e245]: Search or Select Client
            - generic [ref=e246]:
              - generic [ref=e247]:
                - img [ref=e249]
                - textbox "Type client name... (Press Enter to Quick Add)" [active] [ref=e252]: Aisha
                - button "Aisha Khan Bright Ads • 9000000001" [ref=e254]:
                  - generic [ref=e255]:
                    - paragraph [ref=e256]: Aisha Khan
                    - paragraph [ref=e257]: Bright Ads • 9000000001
              - button "Quick Add Client" [ref=e258]:
                - img [ref=e259]
          - generic [ref=e262]:
            - generic [ref=e263]:
              - generic [ref=e264]: Status
              - combobox "Select order status" [ref=e265]:
                - option "New" [selected]
                - option "In Progress"
                - option "Completed"
            - generic [ref=e266]:
              - generic [ref=e267]: Due Date
              - textbox "Order due date" [ref=e268]: 2026-04-16
            - generic [ref=e269]:
              - generic [ref=e270]: Design Value
              - generic [ref=e271]:
                - generic [ref=e272]: ₹
                - spinbutton "Order design value" [ref=e273]: "0"
      - generic [ref=e274]:
        - generic [ref=e275]:
          - generic [ref=e276]:
            - heading "Service Breakdown" [level=3] [ref=e277]
            - paragraph [ref=e278]: Add services and quantities for this order.
          - table [ref=e281]:
            - rowgroup [ref=e282]:
              - row "Service / Description Qty Rate Amount Actions" [ref=e283]:
                - columnheader "Service / Description" [ref=e284]
                - columnheader "Qty" [ref=e285]
                - columnheader "Rate" [ref=e286]
                - columnheader "Amount" [ref=e287]
                - columnheader "Actions" [ref=e288]
            - rowgroup [ref=e289]:
              - row "Toggle quick add service Service Based Unit 1 0 0 Add service line" [ref=e290]:
                - cell "Toggle quick add service Service Based Unit" [ref=e291]:
                  - generic [ref=e293]:
                    - generic [ref=e294]:
                      - generic [ref=e295]:
                        - img [ref=e297]
                        - textbox "Search service... (Enter to Add)" [ref=e300]
                      - button "Toggle quick add service" [ref=e301]:
                        - img [ref=e302]
                    - textbox "Service description" [ref=e303]:
                      - /placeholder: Description...
                    - generic [ref=e304]:
                      - combobox "Service pricing type" [ref=e305]:
                        - option "Service Based" [selected]
                        - option "Flat Amount"
                      - combobox "Service quantity unit" [ref=e306]:
                        - option "Unit" [selected]
                        - option "Sq Ft"
                        - option "Pieces"
                - cell "1" [ref=e307]:
                  - spinbutton "Service quantity" [ref=e308]: "1"
                - cell "0" [ref=e309]:
                  - spinbutton "Service rate" [ref=e310]: "0"
                - cell "0" [ref=e311]:
                  - spinbutton "Service amount" [ref=e312]: "0"
                - cell "Add service line" [ref=e313]:
                  - button "Add service line" [ref=e314]:
                    - img [ref=e315]
        - generic [ref=e316]:
          - generic [ref=e317]:
            - generic [ref=e318]:
              - heading "Payments Received" [level=3] [ref=e319]
              - paragraph [ref=e320]: Track all payments made for this order.
            - button "Add payment" [ref=e321]:
              - img [ref=e322]
              - text: Add Payment
          - table [ref=e325]:
            - rowgroup [ref=e326]:
              - row "Date / Receiver Description Amount Actions" [ref=e327]:
                - columnheader "Date / Receiver" [ref=e328]
                - columnheader "Description" [ref=e329]
                - columnheader "Amount" [ref=e330]
                - columnheader "Actions" [ref=e331]
            - rowgroup [ref=e332]:
              - row "No payments have been recorded yet." [ref=e333]:
                - cell "No payments have been recorded yet." [ref=e334]
    - generic [ref=e335]:
      - generic [ref=e336]:
        - generic [ref=e337]:
          - generic [ref=e338]: Total Services
          - generic [ref=e339]: ₹0.00
        - generic [ref=e340]:
          - generic [ref=e341]: Total Paid
          - generic [ref=e342]: ₹0.00
        - generic [ref=e343]:
          - generic [ref=e344]: Balance Due
          - generic [ref=e345]: ₹0.00
      - generic [ref=e346]:
        - button "Save complete order" [ref=e347]: Save / Update Complete Order
        - button "Close" [ref=e348]
```

# Test source

```ts
  67  |     if (path === '/api/users' && method === 'GET') {
  68  |       return ok(users);
  69  |     }
  70  | 
  71  |     if (path === '/api/users/sync' && method === 'POST') {
  72  |       return ok({});
  73  |     }
  74  | 
  75  |     const orderServicesMatch = path.match(/^\/api\/orders\/(\d+)\/services$/);
  76  |     if (orderServicesMatch && method === 'GET') {
  77  |       const orderId = Number(orderServicesMatch[1]);
  78  |       return ok(state.orderServicesByOrderId[orderId] || []);
  79  |     }
  80  | 
  81  |     if (orderServicesMatch && method === 'POST') {
  82  |       const orderId = Number(orderServicesMatch[1]);
  83  |       const body = await json();
  84  |       const entry = {
  85  |         id: state.nextServiceId++,
  86  |         created_at: new Date().toISOString(),
  87  |         orders_id: orderId,
  88  |         ...body,
  89  |         service_name: services.find((service) => service.id === body.services_id)?.name || 'Service',
  90  |         unit_name: quantityUnits.find((unit) => unit.id === body.quantity_unit)?.name || 'Unit',
  91  |       };
  92  |       state.orderServicesByOrderId[orderId] = [...(state.orderServicesByOrderId[orderId] || []), entry];
  93  |       return ok({ id: entry.id });
  94  |     }
  95  | 
  96  |     const orderPaymentsMatch = path.match(/^\/api\/orders\/(\d+)\/payments$/);
  97  |     if (orderPaymentsMatch && method === 'GET') {
  98  |       const orderId = Number(orderPaymentsMatch[1]);
  99  |       return ok(state.paymentsByOrderId[orderId] || []);
  100 |     }
  101 | 
  102 |     if (path === '/api/orders' && method === 'POST') {
  103 |       const body = await json();
  104 |       const nextOrder = {
  105 |         id: state.nextOrderId++,
  106 |         ...body,
  107 |         client: clients.find((client) => client.id === body.client_id),
  108 |         status: orderStatuses.find((status) => status.id === body.status_id),
  109 |       };
  110 |       state.orders = [nextOrder, ...state.orders];
  111 |       state.orderServicesByOrderId[nextOrder.id] = [];
  112 |       state.paymentsByOrderId[nextOrder.id] = [];
  113 |       return ok({ id: nextOrder.id });
  114 |     }
  115 | 
  116 |     if (path === '/api/payments' && method === 'POST') {
  117 |       const body = await json();
  118 |       const payment = {
  119 |         id: state.nextPaymentId++,
  120 |         created_at: new Date().toISOString(),
  121 |         order: body.order_id,
  122 |         ...body,
  123 |         received_by_name: users.find((user) => Number(user.id) === body.received_by)?.full_name || 'Unknown',
  124 |       };
  125 |       state.paymentsByOrderId[body.order_id] = [...(state.paymentsByOrderId[body.order_id] || []), payment];
  126 |       return ok({ id: payment.id });
  127 |     }
  128 | 
  129 |     const updateOrderMatch = path.match(/^\/api\/orders\/(\d+)$/);
  130 |     if (updateOrderMatch && method === 'PATCH') {
  131 |       const orderId = Number(updateOrderMatch[1]);
  132 |       const body = await json();
  133 |       state.orders = state.orders.map((order) =>
  134 |         order.id === orderId
  135 |           ? {
  136 |               ...order,
  137 |               ...body,
  138 |               client: body.client_id ? clients.find((client) => client.id === body.client_id) : order.client,
  139 |               status: body.status_id ? orderStatuses.find((status) => status.id === body.status_id) : order.status,
  140 |             }
  141 |           : order
  142 |       );
  143 |       return ok({});
  144 |     }
  145 | 
  146 |     return route.fulfill({
  147 |       status: 404,
  148 |       contentType: 'application/json',
  149 |       body: JSON.stringify({ error: `Unhandled route: ${method} ${path}` }),
  150 |     });
  151 |   });
  152 | 
  153 |   await page.goto('/');
  154 | 
  155 |   await page.getByRole('button', { name: 'Orders', exact: true }).click();
  156 |   await expect(page.getByText('Order #501')).toBeVisible();
  157 | 
  158 |   await page.getByLabel('Search orders').fill('Bright');
  159 |   await expect(page.getByText('Order #501')).toBeVisible();
  160 |   await expect(page.getByText('Order #502')).toHaveCount(0);
  161 |   await page.getByLabel('Search orders').fill('');
  162 | 
  163 |   await page.getByLabel('Create new order').click();
  164 |   await expect(page.getByLabel('Save complete order')).toBeVisible();
  165 | 
  166 |   await page.getByPlaceholder('Type client name...').fill('Aisha');
> 167 |   await page.getByText('Aisha Khan').first().click();
      |                                              ^ Error: locator.click: Test timeout of 30000ms exceeded.
  168 |   await page.getByLabel('Select order status').selectOption('1');
  169 |   await page.getByLabel('Order design value').fill('250');
  170 |   await page.getByPlaceholder('Search service...').fill('Flex');
  171 |   await page.getByText('Flex Banner').first().click();
  172 |   await page.getByRole('spinbutton', { name: 'Service quantity' }).fill('2');
  173 |   await page.getByRole('spinbutton', { name: 'Service amount' }).fill('240');
  174 |   await page.getByLabel('Add service line').click();
  175 | 
  176 |   await page.getByLabel('Add payment').click();
  177 |   await page.getByLabel('Payment receiver').selectOption('7');
  178 |   await page.getByLabel('Payment amount').fill('100');
  179 |   await page.getByLabel('Payment description').fill('Advance');
  180 |   await page.getByLabel('Save payment').click();
  181 | 
  182 |   await page.getByLabel('Save complete order').click();
  183 | 
  184 |   await expect(page.getByText('Complete order saved successfully.')).toBeVisible();
  185 |   await expect(page.getByText('Order #601')).toBeVisible();
  186 | });
  187 | 
```