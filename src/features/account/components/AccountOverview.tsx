"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
} from "@/components/ui/item";
import { Link } from "@/components/ui/link";
import { toast } from "@/components/ui/toast";
import { AccountOverviewSkeleton } from "@/features/account/components/AccountSkeleton";
import { EditProfileDialog } from "@/features/account/components/EditProfileDialog";
import { PasswordDialog } from "@/features/account/components/PasswordDialog";
import { UserInitials } from "@/features/auth/components/UserInitials";
import { useAuthActions } from "@/features/auth/hooks/use-auth-actions";
import { useSession } from "@/features/auth/hooks/use-session";
import type { PublicUser } from "@/features/auth/types";
import { formatMobile } from "@/features/auth/utils/identity";
import { displayName } from "@/features/auth/utils/user";
import { OrderStatusBadge } from "@/features/orders/components/OrderStatusBadge";
import { useUserOrders } from "@/features/orders/hooks/use-orders";
import type { Order } from "@/features/orders/types";
import { formatDate, formatPrice, pluralize } from "@/lib/format";
import type { Route } from "next";

function Overview({ user, orders }: { user: PublicUser; orders: Order[] }) {
  const { logout } = useAuthActions();
  const totalSpent = orders.reduce((sum, order) => sum + order.totals.total, 0);
  const itemsBought = orders.reduce(
    (sum, order) =>
      sum + order.items.reduce((count, line) => count + line.quantity, 0),
    0,
  );
  const recent = orders.slice(0, 3);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex items-center gap-3">
            <Avatar size="lg">
              <AvatarFallback className="bg-primary text-primary-foreground">
                <UserInitials name={user.name} />
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-col">
              <CardTitle className="truncate">{displayName(user)}</CardTitle>
              <CardDescription className="flex flex-col">
                {user.mobile && (
                  <span className="truncate" dir="ltr">
                    {formatMobile(user.mobile)}
                  </span>
                )}
                {user.email && <span className="truncate">{user.email}</span>}
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <Badge variant={user.role === "admin" ? "default" : "secondary"}>
              {user.role === "admin" ? "Admin" : "Customer"}
            </Badge>
            Member since {formatDate(user.createdAt)}
          </CardContent>
          <CardFooter className="mt-auto flex-wrap gap-2">
            <EditProfileDialog user={user} />
            <PasswordDialog />
            {user.role === "admin" && (
              <Button
                size="sm"
                variant="outline"
                nativeButton={false}
                render={<Link href="/admin" />}
              >
                Admin
              </Button>
            )}
            <Button
              size="sm"
              variant="ghost"
              onClick={async () => {
                await logout();
                toast.add({ title: "Signed out" });
              }}
            >
              Sign out
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Orders placed</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {orders.length}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {pluralize(itemsBought, "item")} in total
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardDescription>Total spent</CardDescription>
            <CardTitle className="text-3xl tabular-nums">
              {formatPrice(totalSpent)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Including shipping
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent orders</CardTitle>
          <CardDescription>Your latest purchases.</CardDescription>
          {orders.length > 0 && (
            <CardAction>
              <Button
                variant="outline"
                size="sm"
                nativeButton={false}
                render={<Link href="/account/orders" />}
              >
                View all
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {recent.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyTitle>No orders yet</EmptyTitle>
                <EmptyDescription>
                  When you place an order it will show up here.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button nativeButton={false} render={<Link href="/products" />}>
                  Start shopping
                </Button>
              </EmptyContent>
            </Empty>
          ) : (
            <ItemGroup className="gap-2">
              {recent.map((order) => (
                <Item
                  key={order.id}
                  variant="outline"
                  render={
                    <Link href={`/account/orders#${order.number}` as Route} />
                  }
                >
                  <ItemContent>
                    <ItemTitle>
                      {order.number}
                      <OrderStatusBadge status={order.status} />
                    </ItemTitle>
                    <ItemDescription>
                      {formatDate(order.createdAt)} ·{" "}
                      {pluralize(
                        order.items.reduce((n, line) => n + line.quantity, 0),
                        "item",
                      )}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions className="font-medium tabular-nums">
                    {formatPrice(order.totals.total)}
                  </ItemActions>
                </Item>
              ))}
            </ItemGroup>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function AccountOverview() {
  const { user } = useSession();
  const { orders, hydrated } = useUserOrders();
  // AccountShell redirects signed-out visitors; show a skeleton meanwhile,
  // and until the orders have loaded.
  if (!user || !hydrated) return <AccountOverviewSkeleton />;
  return <Overview user={user} orders={orders} />;
}

export { AccountOverview };
