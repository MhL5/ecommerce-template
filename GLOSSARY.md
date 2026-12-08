# Shop

A single-seller online store that can sell any kind of physical product, built to run one real store and to serve as a template for others.

## Catalog

**Product**:
A thing the shop sells, as customers see it on one product page. It is never bought directly; a Variant of it is.
_Avoid_: Item, listing

**Option**:
An axis a Product's Variants differ on, such as Color or Size. Defined per Product.
_Avoid_: Variation type, dimension

**Option Value**:
One choice on an Option, such as Red or XL.
_Avoid_: Variation

**Variant**:
One sellable combination of Option Values. It owns the SKU, price and stock, and it is what goes into a Cart and onto an Order.
_Avoid_: SKU (that is a field of the Variant), sub-product

**Default Variant**:
The single Variant a Product without Options has, so every Product is bought through a Variant.

**Attribute**:
A shop-wide, typed descriptive fact about a Product or Variant, such as Material: Leather. It never creates separate stock and can be used to filter listings.
_Avoid_: Spec, property, feature, tag

## People

**Customer**:
A person with an account who shops in the store. An account is identified by its mobile number.
_Avoid_: User (that is any account, including Admins), client, buyer

**Verification Code**:
A short-lived code sent by SMS that proves a person controls a mobile number.
_Avoid_: OTP, PIN, token

**Guest**:
A person shopping without an account. A Guest can fill a Cart and place an Order.
_Avoid_: Anonymous user, visitor

**Admin**:
A person who runs the store: manages the catalog, Orders and Customers.
_Avoid_: Operator, staff, seller

## Buying

**Cart**:
The Variants and quantities a Customer or Guest intends to buy. It holds no stock.
_Avoid_: Basket, bag

**Order**:
A Customer's or Guest's committed purchase: a snapshot of the Cart's lines, prices, address and Shipping Method at the moment it was placed.
_Avoid_: Purchase, transaction, checkout

**Shipping Method**:
A delivery option the store offers, with its own price and delivery time.
_Avoid_: Carrier, shipping rate

**Tracking Code**:
The code a delivery company gives a shipped Order, shown to the buyer.
_Avoid_: Tracking number, waybill

## Order lifecycle

**Pending Payment**:
An Order that has been placed and holds its stock but has not been paid yet. It becomes Cancelled if payment fails or times out.

**Processing**:
A paid Order that has not been shipped yet.

**Shipped**:
An Order that has been handed to the delivery company and has a Tracking Code.

**Delivered**:
An Order that has reached the buyer.

**Cancelled**:
An Order that will not be fulfilled. Its stock goes back to the Variants.

**Refunded**:
A Cancelled or Delivered Order whose money an Admin has returned outside the store and recorded as returned.
_Avoid_: Returned (returns are not supported)
