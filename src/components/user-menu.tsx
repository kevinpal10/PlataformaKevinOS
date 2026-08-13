"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/server/actions/auth";
import type { UserRole } from "@/types/database";

export function UserMenu({
  name,
  avatarUrl,
  role,
}: {
  name: string;
  avatarUrl: string | null;
  role: UserRole;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className="h-9 gap-2 px-2"
            aria-label={`Menú de cuenta de ${name}`}
          >
            <Avatar className="h-7 w-7">
              <AvatarImage src={avatarUrl ?? undefined} alt="" />
              <AvatarFallback>{name.slice(0, 1).toUpperCase()}</AvatarFallback>
            </Avatar>
            <span className="hidden text-sm font-medium sm:inline">{name}</span>
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Mi cuenta</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem render={<Link href="/dashboard">Mi panel</Link>} />
          <DropdownMenuItem render={<Link href="/purchases">Mis compras</Link>} />
          {(role === "instructor" || role === "admin") && (
            <DropdownMenuItem render={<Link href="/instructor">Panel de instructor</Link>} />
          )}
          <DropdownMenuItem render={<Link href="/profile">Editar perfil</Link>} />
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          disabled={pending}
          onSelect={(e) => {
            e.preventDefault();
            startTransition(() => signOut());
          }}
        >
          Cerrar sesión
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
