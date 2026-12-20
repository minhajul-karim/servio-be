# Servio

Ordering platform for restaurant chains. One company runs several brands, each brand runs several stores.

## Language

**Company**:
The business that owns one or more brands.
_Avoid_: organization, tenant

**Brand**:
A customer-facing restaurant name under a company (e.g. a pizza brand and a burger brand of the same company).
_Avoid_: chain, label

**Store**:
One physical location of a brand, where customers order from.
_Avoid_: restaurant, outlet, branch

**Super admin**:
Platform operator who manages companies, brands and stores. Created only by promoting an existing user with a seed script, never through signup.

## Relationships

- A **Company** has one or more **Brands**
- A **Brand** belongs to exactly one **Company** and has one or more **Stores**
- A **Store** belongs to exactly one **Brand**

## Flagged ambiguities

- "Restaurant" was used for what is now **Store**; the schema renames it.
