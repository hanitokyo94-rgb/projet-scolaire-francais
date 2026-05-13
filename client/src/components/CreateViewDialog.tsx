import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertViewSchema, type InsertView } from "@shared/schema";
import { useCreateView } from "@/hooks/use-views";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2 } from "lucide-react";

interface CreateViewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateViewDialog({ open, onOpenChange }: CreateViewDialogProps) {
  const { mutate: createView, isPending } = useCreateView();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<InsertView>({
    resolver: zodResolver(insertViewSchema),
    defaultValues: {
      name: "",
      type: "issue",
      filter: {},
      isFavorite: false,
    },
  });

  const onSubmit = (data: InsertView) => {
    setError(null);
    createView(data, {
      onSuccess: () => {
        form.reset();
        onOpenChange(false);
      },
      onError: (err) => {
        setError(err.message);
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] bg-[#1C1C1F] border border-[#2E2E32] text-foreground shadow-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-medium tracking-tight">Create new view</DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Save a set of filters as a view for quick access.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Name
            </Label>
            <Input
              id="name"
              placeholder="e.g., My High Priority Issues"
              className="bg-[#121214] border-[#2E2E32] focus:border-primary/50 transition-colors"
              {...form.register("name")}
            />
            {form.formState.errors.name && (
              <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
              Type
            </Label>
            <RadioGroup
              defaultValue="issue"
              onValueChange={(val) => form.setValue("type", val)}
              className="flex gap-4"
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="issue" id="r-issue" className="border-muted-foreground/40 text-primary" />
                <Label htmlFor="r-issue" className="font-normal cursor-pointer">Issues</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="project" id="r-project" className="border-muted-foreground/40 text-primary" />
                <Label htmlFor="r-project" className="font-normal cursor-pointer">Projects</Label>
              </div>
            </RadioGroup>
          </div>

          {error && (
            <div className="p-3 rounded bg-destructive/10 text-destructive text-sm border border-destructive/20">
              {error}
            </div>
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="text-muted-foreground hover:text-foreground"
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={isPending}
              className="bg-primary hover:bg-primary/90 text-white font-medium shadow-lg shadow-primary/20"
            >
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create View
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
