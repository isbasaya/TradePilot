"use client";

import { useEffect, useState } from "react";
import { ChevronsUpDownIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export interface HsCodeOption {
  hsCode: string;
  description: string;
}

interface HsCodeComboboxProps {
  value: HsCodeOption | null;
  onChange: (value: HsCodeOption) => void;
  placeholder?: string;
}

export function HsCodeCombobox({ value, onChange, placeholder = "Search HS code or product..." }: HsCodeComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [options, setOptions] = useState<HsCodeOption[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      setOptions([]);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/v1/hs-codes?q=${encodeURIComponent(query)}`, { signal: controller.signal })
        .then((res) => res.json())
        .then((json) => setOptions(json.results ?? []))
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(buttonVariants({ variant: "outline" }), "w-full justify-between font-normal")}
      >
        <span className="truncate">
          {value ? `${value.hsCode} — ${value.description}` : placeholder}
        </span>
        <ChevronsUpDownIcon className="opacity-50" />
      </PopoverTrigger>
      <PopoverContent className="w-(--anchor-width) p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder={placeholder} value={query} onValueChange={setQuery} />
          <CommandList>
            {query.trim().length < 2 ? (
              <CommandEmpty>Type at least 2 characters...</CommandEmpty>
            ) : loading ? (
              <CommandEmpty>Searching...</CommandEmpty>
            ) : (
              <CommandEmpty>No matching HS codes in the curated MVP set.</CommandEmpty>
            )}
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.hsCode}
                  value={option.hsCode}
                  onSelect={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                >
                  <span className="font-mono text-xs text-muted-foreground">{option.hsCode}</span>
                  <span className="truncate">{option.description}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
