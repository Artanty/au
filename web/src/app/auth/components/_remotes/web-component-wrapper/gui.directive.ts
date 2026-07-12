import {
  Directive, ElementRef, Renderer2,
  ViewContainerRef, Input, OnInit, OnDestroy, Injector,
  ComponentRef, EmbeddedViewRef
} from '@angular/core';
import { WebComponentWrapperComponent } from './web-component-wrapper';
import { buildCustomElName, waitForWebComponent, FormHTMLElement } from './web-component-utils';

@Directive({
  selector: '[gui]',
  standalone: true,
})
export class GuiDirective implements OnInit, OnDestroy {
  @Input() inputs: Record<string, any> = {};
  @Input() outputs: Record<string, (event: any) => void> = {};

  private element!: FormHTMLElement;
  private componentRef: ComponentRef<WebComponentWrapperComponent> | null = null;
  private placeholderElement: HTMLElement | null = null;
  private isDestroyed = false;

  constructor(
    private el: ElementRef,
    private renderer: Renderer2,
    private viewContainerRef: ViewContainerRef,
    private injector: Injector,
  ) {}

  async ngOnInit() {
    this.element = this.el.nativeElement;
    const elementKey = buildCustomElName(this.element);

    try {
      const customElementName = await this.resolveElement(elementKey);
      
      if (this.isDestroyed) return;

      this.hideOriginal();
      this.clearError();

      // Create a NEW view container for THIS directive instance
      // Clear the existing view container first
      this.viewContainerRef.clear();
      
      // Create the component in THIS directive's view container
      this.componentRef = this.viewContainerRef.createComponent(
        WebComponentWrapperComponent,
        { 
          injector: this.injector,
          // Create a new index for each component
          index: this.viewContainerRef.length
        }
      );

      const instance = this.componentRef.instance;
      instance.componentName = customElementName;
      instance.inputs = { 
        ...this.inputs, 
        type: this.inputs['type'] ?? this.element.type 
      };
      instance.outputs = this.outputs;
      
      // Force change detection
      this.componentRef.changeDetectorRef.detectChanges();

    } catch (error) {
      console.warn(`Failed to render web component for ${elementKey}:`, error);
      // Fallback: keep the original native HTML element as-is
      // Remove hidden styles if they were applied
      this.renderer.removeStyle(this.element, 'display');
      this.renderer.removeAttribute(this.element, 'aria-hidden');
    }
  }

  private async resolveElement(elementKey: string): Promise<string> {
    const ElementsMap: Record<string, string> = {
      'SELECT__SELECT_ONE': 'gui-select',
      'INPUT__RADIO': 'gui-toggle',
      'INPUT__TEXT': 'gui-input',
      'INPUT__PASSWORD': 'gui-input',
      'INPUT__NUMBER': 'gui-input-number',
      'INPUT__COLOR': 'gui-input-color',
      'BUTTON__SUBMIT': 'gui-button',
      'BUTTON__BUTTON': 'gui-button',
      'DIV__DROPDOWN': 'gui-dropdown',
    };

    const customElementName = ElementsMap[elementKey];
    if (!customElementName) {
      throw new Error(`Unknown element: ${elementKey}`);
    }

    await waitForWebComponent(customElementName);
    return customElementName;
  }

  private hideOriginal() {
    this.renderer.setStyle(this.element, 'display', 'none');
    this.renderer.setAttribute(this.element, 'aria-hidden', 'true');
  }

  private clearError() {
    if (this.placeholderElement?.parentNode) {
      this.renderer.removeChild(this.placeholderElement.parentNode, this.placeholderElement);
      this.placeholderElement = null;
    }
  }

  ngOnDestroy() {
    this.isDestroyed = true;
    
    if (this.componentRef) {
      this.componentRef.destroy();
      this.componentRef = null;
    }
    
    this.clearError();
    
    // Restore the original element
    if (this.element) {
      this.renderer.removeStyle(this.element, 'display');
      this.renderer.removeAttribute(this.element, 'aria-hidden');
    }
  }
}