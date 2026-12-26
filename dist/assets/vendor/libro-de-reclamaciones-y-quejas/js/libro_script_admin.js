jQuery(document).ready(function () {

    // Static site: the original plugin loaded provincias/distritos from WordPress admin-ajax.
    // There is no backend here, so #prov and #dist are plain text inputs (see libro-de-reclamaciones.html).

    jQuery(".edad").click(function (evento) {

        var edad = jQuery('input:radio[name=flag_menor]:checked').val();

        if (edad == '1') {
            jQuery("#title_tutor").css("display", "block");
            jQuery("#datos_tutor").css("display", "block");
            jQuery("#doc_tutor").css("display", "block");
        } else {
            jQuery("#title_tutor").css("display", "none");
            jQuery("#datos_tutor").css("display", "none");
            jQuery("#doc_tutor").css("display", "none");
        }
    });

    if (jQuery('#rt_form_libro').length) {
        
        jQuery.extend(jQuery.validator.messages, {
            required: "Este campo es obligatorio.",
            email: "Ingrese un correo electrónico válido."
        });

        jQuery("#rt_form_libro").validate({
            rules:
                    {
                        flag_menor: {required: true},
                        acepto: {required: true}
                    },
            messages: {
                nombres: "Ingrese su nombre",
                paterno: "Ingrese su apellido paterno",
                materno: "Ingrese su apellido materno",
                tipo_doc: "Ingrese tipo de documento",
                nro_doc: "Ingrese número de documento",
                cel: "Ingrese su celular",
                dep: "Seleccione su departamento",
                prov: "Ingrese provincia",
                dist: "Ingrese distrito",
                direccion: "Ingrese su dirección",
                correo: "Ingrese su correo",
                nro_pedido: "Ingrese número de pedido",
                tienda: "Ingrese tienda",
                tipo_reclamo: "Ingrese tipo de reclamo",
                tipo_consumo: "Ingrese tipo de reclamo",
                fch_reclamo: "Ingrese fecha de reclamo",
                descripcion: "Ingrese descripción del producto/servicio",
                fch_compra: "Ingrese fecha de compra",
                detalle_reclamo: "Ingrese detalle del reclamo",
                pedido_cliente: "Ingrese su pedido",
                flag_menor: "¿Eres menor de edad?",
                acepto: "Campo obligatorio ",
                politica: "Debes aceptar la Política de privacidad"

            }
        });
    }

});
